export type Coordinate = {
  latitude: number;
  longitude: number;
};

export type ReportCategory =
  | 'Jalan berlubang'
  | 'Jalan rusak'
  | 'Banjir'
  | 'Tanah longsor'
  | 'Infrastruktur umum rusak';

export type HazardLevel = 'Rendah' | 'Sedang' | 'Tinggi';
export type ReportStatus = 'Baru' | 'Dalam penanganan' | 'Selesai';
export type ReportSource = 'simulasi' | 'warga';
export type SyncStatus = 'pending' | 'uploading' | 'synced' | 'failed';

export type ReportSync = {
  status: SyncStatus;
  idempotencyKey: string;
  retryCount: number;
  serverId?: string;
  remotePhotoPath?: string;
  lastError?: string;
  nextRetryAt?: string;
  updatedAt: string;
};

export type ReportStatusEvent = {
  clientId: string;
  status: ReportStatus;
  changedAt: string;
  changedBy?: string;
};

export type InfrastructureReport = {
  id: string;
  title: string;
  category: ReportCategory;
  description: string;
  coordinate: Coordinate;
  hazard: HazardLevel;
  status: ReportStatus;
  reportedAt: string;
  source?: ReportSource;
  photoUri?: string;
  sync?: ReportSync;
};

export type ReportDraft = {
  title: string;
  description: string;
  category: ReportCategory;
  hazard: HazardLevel;
  coordinate?: Coordinate;
  photoUri?: string;
};
