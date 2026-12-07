import type { InfrastructureReport } from '@/types/report';

// Seluruh titik dan deskripsi di sini adalah data simulasi untuk demonstrasi.
export const MOCK_REPORTS: InfrastructureReport[] = [
  {
    id: 'sim-001',
    title: 'Lubang besar dekat persimpangan',
    category: 'Jalan berlubang',
    description:
      'Lubang memenuhi sebagian lajur dan berisiko untuk pengendara motor.',
    coordinate: { latitude: -6.9149, longitude: 107.6224 },
    hazard: 'Tinggi',
    status: 'Baru',
    reportedAt: 'Simulasi • 12 menit lalu',
    source: 'simulasi',
  },
  {
    id: 'sim-002',
    title: 'Genangan setelah hujan',
    category: 'Banjir',
    description:
      'Air setinggi mata kaki menutup jalur lambat di sekitar taman.',
    coordinate: { latitude: -6.9205, longitude: 107.6153 },
    hazard: 'Sedang',
    status: 'Dalam penanganan',
    reportedAt: 'Simulasi • 38 menit lalu',
    source: 'simulasi',
  },
  {
    id: 'sim-003',
    title: 'Permukaan jalan mengelupas',
    category: 'Jalan rusak',
    description: 'Aspal terkelupas sepanjang beberapa meter di sisi jalan.',
    coordinate: { latitude: -6.9109, longitude: 107.6144 },
    hazard: 'Sedang',
    status: 'Baru',
    reportedAt: 'Simulasi • 1 jam lalu',
    source: 'simulasi',
  },
  {
    id: 'sim-004',
    title: 'Lampu penerangan tidak menyala',
    category: 'Infrastruktur umum rusak',
    description:
      'Beberapa lampu jalan di trotoar tidak menyala pada malam hari.',
    coordinate: { latitude: -6.9242, longitude: 107.6218 },
    hazard: 'Rendah',
    status: 'Dalam penanganan',
    reportedAt: 'Simulasi • 2 jam lalu',
    source: 'simulasi',
  },
  {
    id: 'sim-005',
    title: 'Tebing kecil rawan runtuh',
    category: 'Tanah longsor',
    description: 'Tanah di sisi jalan retak setelah hujan deras.',
    coordinate: { latitude: -6.9064, longitude: 107.6278 },
    hazard: 'Tinggi',
    status: 'Baru',
    reportedAt: 'Simulasi • 3 jam lalu',
    source: 'simulasi',
  },
];
