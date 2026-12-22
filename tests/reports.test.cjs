const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
// Compile pure domain modules in memory; no React Native runtime or test dependency needed.
require.extensions['.ts'] = (module, filename) => {
  const result = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  module._compile(result.outputText, filename);
};
const {
  createReportRepository,
  STORAGE_KEY,
  LEGACY_KEY,
} = require('../src/stores/reportRepository.ts');
const {
  EMPTY_DRAFT,
  formatReportDate,
  matchesSearch,
  isReport,
} = require('../src/utils/reports.ts');
const {
  haversineDistanceMeters,
  formatDistance,
} = require('../src/utils/distance.ts');
const { getAdaptiveDistanceInterval } = require('../src/utils/location.ts');
const report = (id = 'one', extra = {}) => ({
  ...EMPTY_DRAFT,
  id,
  title: 'Jalan rusak',
  description: 'Dekat sekolah',
  coordinate: { latitude: -6.9, longitude: 107.6 },
  status: 'Baru',
  reportedAt: '2026-12-07T05:00:00.000Z',
  source: 'warga',
  ...extra,
});
function fixture(initial = {}) {
  const memory = new Map(Object.entries(initial));
  const removed = [];
  const storage = {
    getItem: async (key) => memory.get(key) ?? null,
    setItem: async (key, value) => {
      memory.set(key, value);
    },
  };
  const photos = {
    persist: async (uri) =>
      uri.startsWith('file:owned/')
        ? uri
        : `file:owned/${uri.split('/').pop()}`,
    remove: async (uri) => {
      removed.push(uri);
    },
  };
  return {
    memory,
    removed,
    storage,
    photos,
    repo: createReportRepository(storage, photos),
  };
}

test('existing v1 reports migrate without modifying the original', async () => {
  const legacy = JSON.stringify([
    report('legacy', { reportedAt: 'Baru saja' }),
  ]);
  const { repo, memory } = fixture({ [LEGACY_KEY]: legacy });
  await repo.load();
  assert.equal(repo.getSnapshot().reports[0].id, 'legacy');
  await repo.saveReport(report('new'));
  assert.equal(JSON.parse(memory.get(STORAGE_KEY)).reports.length, 2);
  assert.equal(memory.get(LEGACY_KEY), legacy);
});

test('corrupt JSON and malformed records block writes instead of silently losing data', async () => {
  for (const raw of [
    '{bad',
    JSON.stringify({
      reports: [report('bad', { hazard: 'invalid' })],
      draft: null,
    }),
    JSON.stringify({
      reports: [report('bad', { coordinate: { latitude: 999, longitude: 0 } })],
      draft: null,
    }),
  ]) {
    const { repo, memory } = fixture({ [STORAGE_KEY]: raw });
    await repo.load();
    assert.equal(repo.getSnapshot().hydrated, false);
    await assert.rejects(repo.saveReport(report()));
    assert.equal(memory.get(STORAGE_KEY), raw);
  }
});

test('a failed read can be retried without overwriting persisted reports', async () => {
  const { repo, storage } = fixture({
    [LEGACY_KEY]: JSON.stringify([report()]),
  });
  const read = storage.getItem;
  storage.getItem = async () => {
    throw new Error('unavailable');
  };
  await repo.load();
  assert.equal(repo.getSnapshot().hydrated, false);
  storage.getItem = read;
  await repo.load();
  assert.equal(repo.getSnapshot().reports.length, 1);
  assert.equal(repo.getSnapshot().error, null);
});

test('simultaneous submissions retain every report and notify all subscribers', async () => {
  const { repo } = fixture();
  let first = 0;
  let second = 0;
  const unsubscribe = repo.subscribe(() => first++);
  repo.subscribe(() => second++);
  await Promise.all(
    Array.from({ length: 12 }, (_, i) => repo.saveReport(report(String(i)))),
  );
  assert.equal(repo.getSnapshot().reports.length, 12);
  assert.equal(first, second);
  unsubscribe();
  await repo.removeReport('0');
  assert.equal(second, first + 1);
});

test('storage failure rolls back visible data, cleans copied photo, and permits retry', async () => {
  const { repo, storage, removed } = fixture();
  await repo.load();
  const write = storage.setItem;
  storage.setItem = async () => {
    throw new Error('disk full');
  };
  await assert.rejects(
    repo.saveReport(report('one', { photoUri: 'file:cache/a.jpg' })),
    /disk full/,
  );
  assert.equal(repo.getSnapshot().reports.length, 0);
  assert.deepEqual(removed, ['file:owned/a.jpg']);
  storage.setItem = write;
  await repo.saveReport(report());
  assert.equal(repo.getSnapshot().reports.length, 1);
});

test('draft and its durable photo survive restart, then promote without duplicates', async () => {
  const f = fixture();
  await f.repo.saveDraft({
    ...EMPTY_DRAFT,
    title: 'Draft',
    photoUri: 'file:cache/a.jpg',
  });
  const restarted = createReportRepository(f.storage, f.photos);
  await restarted.load();
  const draft = restarted.getSnapshot().draft;
  assert.equal(draft.photoUri, 'file:owned/a.jpg');
  await restarted.saveReport(report('one', { photoUri: draft.photoUri }), true);
  await restarted.saveReport(report('one', { photoUri: draft.photoUri }), true);
  assert.equal(restarted.getSnapshot().reports.length, 1);
  assert.equal(restarted.getSnapshot().draft, null);
  assert.deepEqual(f.removed, []);
});

test('editing and deletion preserve shared photos until their last reference is removed', async () => {
  const f = fixture();
  await f.repo.saveReport(report('one', { photoUri: 'file:cache/a.jpg' }));
  await f.repo.saveDraft({ ...EMPTY_DRAFT, photoUri: 'file:owned/a.jpg' });
  await f.repo.saveReport(
    report('one', { title: 'Diperbarui', photoUri: 'file:owned/a.jpg' }),
    false,
    true,
  );
  assert.equal(f.repo.getSnapshot().reports[0].title, 'Diperbarui');
  await f.repo.removeReport('one');
  assert.deepEqual(f.removed, []);
  await f.repo.discardDraft();
  assert.deepEqual(f.removed, ['file:owned/a.jpg']);
  await assert.rejects(
    f.repo.saveReport(report('one'), false, true),
    /dihapus/,
  );
});

test('delete failure keeps the report and photo', async () => {
  const f = fixture();
  await f.repo.saveReport(report('one', { photoUri: 'file:cache/a.jpg' }));
  f.storage.setItem = async () => {
    throw new Error('disk full');
  };
  await assert.rejects(f.repo.removeReport('one'));
  assert.equal(f.repo.getSnapshot().reports.length, 1);
  assert.deepEqual(f.removed, []);
});

test('failed photo persistence never publishes or writes a report', async () => {
  const f = fixture();
  f.photos.persist = async () => {
    throw new Error('missing photo');
  };
  await assert.rejects(
    f.repo.saveReport(report('one', { photoUri: 'file:cache/a.jpg' })),
  );
  assert.equal(f.repo.getSnapshot().reports.length, 0);
  assert.equal(f.memory.has(STORAGE_KEY), false);
});

test('new reports enter the durable sync queue and complete only after confirmation', async () => {
  const f = fixture();
  await f.repo.saveReport(report('queued', { photoUri: 'file:cache/a.jpg' }));
  const queued = f.repo.getSnapshot().reports[0];
  assert.equal(queued.sync.status, 'pending');
  assert.equal(queued.sync.idempotencyKey, 'queued');
  await f.repo.updateSync('queued', {
    status: 'uploading',
    retryCount: 1,
  });
  assert.equal(f.repo.getSnapshot().reports[0].sync.status, 'uploading');
  await f.repo.completeSync('queued', {
    serverId: 'server-1',
    remotePhotoPath: 'user/queued.jpg',
  });
  const synced = f.repo.getSnapshot().reports[0];
  assert.equal(synced.sync.status, 'synced');
  assert.equal(synced.sync.serverId, 'server-1');
  assert.equal(synced.photoUri, 'file:owned/a.jpg');
  assert.deepEqual(f.removed, []);
});

test('validation rejects missing fields and unsupported image URI schemes', () => {
  assert.equal(isReport(report()), true);
  for (const extra of [
    { title: ' ' },
    { category: 'unknown' },
    { description: '' },
    { photoUri: 'javascript:alert(1)' },
    { coordinate: null },
    { status: 'unknown' },
  ])
    assert.equal(isReport(report('x', extra)), false);
});

test('search handles case, whitespace, multiple terms, and no matches', () => {
  assert.equal(matchesSearch(report(), ' JALAN sekolah '), true);
  assert.equal(matchesSearch(report(), 'banjir'), false);
  assert.equal(matchesSearch(report(), '  '), true);
});

test('dates never keep presenting legacy timestamps as just now', () => {
  assert.equal(formatReportDate('Baru saja'), 'Waktu tidak tercatat');
  assert.match(formatReportDate('2026-12-07T05:00:00.000Z'), /2026/);
  assert.equal(formatReportDate('Simulasi • 1 jam lalu'), 'Data contoh');
});

test('distance calculations and GPS intervals remain valid at boundaries', () => {
  const zero = { latitude: 0, longitude: 0 };
  assert.equal(haversineDistanceMeters(zero, zero), 0);
  assert.ok(
    Math.abs(
      haversineDistanceMeters(zero, { latitude: 0, longitude: 0.01 }) - 1111.95,
    ) < 1,
  );
  assert.throws(() =>
    haversineDistanceMeters(zero, { latitude: NaN, longitude: 0 }),
  );
  assert.equal(formatDistance(500), '500 m');
  assert.equal(formatDistance(1500), '1.5 km');
  assert.deepEqual(
    [
      getAdaptiveDistanceInterval('ios', true),
      getAdaptiveDistanceInterval('android', true),
      getAdaptiveDistanceInterval('ios', false),
      getAdaptiveDistanceInterval('android', false),
    ],
    [20, 30, 60, 100],
  );
});
