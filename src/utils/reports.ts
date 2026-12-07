import type { InfrastructureReport, ReportDraft } from '../types/report';
import { isValidCoordinate } from './distance';

export const CATEGORIES = [
  'Jalan berlubang',
  'Jalan rusak',
  'Banjir',
  'Tanah longsor',
  'Infrastruktur umum rusak',
] as const;
export const HAZARDS = ['Rendah', 'Sedang', 'Tinggi'] as const;
export const REPORT_STATUSES = ['Baru', 'Dalam penanganan', 'Selesai'] as const;
export const EMPTY_DRAFT: ReportDraft = {
  title: '',
  description: '',
  category: 'Jalan berlubang',
  hazard: 'Sedang',
};
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export function isDraft(value: unknown): value is ReportDraft {
  if (!isObject(value)) return false;
  return (
    typeof value.title === 'string' &&
    value.title.length <= 80 &&
    typeof value.description === 'string' &&
    value.description.length <= 400 &&
    CATEGORIES.some((category) => category === value.category) &&
    HAZARDS.some((hazard) => hazard === value.hazard) &&
    (value.photoUri === undefined ||
      (typeof value.photoUri === 'string' &&
        /^(file:|content:|blob:|data:image\/)/.test(value.photoUri))) &&
    (value.coordinate === undefined ||
      (isObject(value.coordinate) &&
        typeof value.coordinate.latitude === 'number' &&
        typeof value.coordinate.longitude === 'number' &&
        isValidCoordinate({
          latitude: value.coordinate.latitude,
          longitude: value.coordinate.longitude,
        })))
  );
}
export function isReport(value: unknown): value is InfrastructureReport {
  if (!isObject(value)) return false;
  const record = value;
  return (
    isDraft(value) &&
    !!value.coordinate &&
    typeof record.id === 'string' &&
    record.id.length > 0 &&
    value.title.trim().length > 0 &&
    value.description.trim().length > 0 &&
    record.source === 'warga' &&
    typeof record.reportedAt === 'string' &&
    REPORT_STATUSES.includes(record.status as (typeof REPORT_STATUSES)[number])
  );
}
export function formatReportDate(value: string): string {
  if (value.startsWith('Simulasi')) return 'Data contoh';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Waktu tidak tercatat';
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
export function matchesSearch(report: InfrastructureReport, query: string) {
  const words = query.trim().toLocaleLowerCase('id-ID').split(/\s+/);
  const text =
    `${report.title} ${report.description} ${report.category}`.toLocaleLowerCase(
      'id-ID',
    );
  return words.every((word) => text.includes(word));
}

export function createReportId() {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
