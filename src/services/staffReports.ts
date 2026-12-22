import type {
  HazardLevel,
  InfrastructureReport,
  ReportCategory,
  ReportStatusEvent,
  ReportStatus,
} from '@/types/report';
import { supabase } from '@/services/supabase';

type StaffReportRow = {
  id: string;
  client_id: string;
  title: string;
  category: ReportCategory;
  description: string;
  latitude: number;
  longitude: number;
  hazard: HazardLevel;
  status: ReportStatus;
  reported_at: string;
  photo_path: string | null;
  updated_at: string;
};

function toReport(row: StaffReportRow): InfrastructureReport {
  return {
    id: row.client_id,
    title: row.title,
    category: row.category,
    description: row.description,
    coordinate: { latitude: row.latitude, longitude: row.longitude },
    hazard: row.hazard,
    status: row.status,
    reportedAt: row.reported_at,
    source: 'warga',
    sync: {
      status: 'synced',
      idempotencyKey: row.client_id,
      retryCount: 0,
      serverId: row.id,
      remotePhotoPath: row.photo_path ?? undefined,
      updatedAt: row.updated_at,
    },
  };
}

export async function fetchStaffReports(): Promise<InfrastructureReport[]> {
  const { data, error } = await supabase
    .from('reports')
    .select(
      'id, client_id, title, category, description, latitude, longitude, hazard, status, reported_at, photo_path, updated_at',
    )
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data as StaffReportRow[]).map(toReport);
}

export async function updateStaffReportStatus(
  clientId: string,
  status: ReportStatus,
): Promise<InfrastructureReport> {
  const { data, error } = await supabase.rpc('staff_update_report_status', {
    p_client_id: clientId,
    p_status: status,
  });
  if (error) throw error;
  return toReport(data as StaffReportRow);
}

export async function fetchRemoteStatuses(clientIds: string[]) {
  if (!clientIds.length) return [];
  const { data, error } = await supabase
    .from('reports')
    .select('client_id, status')
    .in('client_id', clientIds);
  if (error) throw error;
  return (data as { client_id: string; status: ReportStatus }[]).map(
    (row) => ({ id: row.client_id, status: row.status }),
  );
}

export async function fetchReportStatusHistories(clientIds: string[]) {
  const histories = new Map<string, ReportStatusEvent[]>();
  if (!clientIds.length) return histories;
  const { data, error } = await supabase
    .from('report_status_history')
    .select('client_id, status, changed_at, changed_by')
    .in('client_id', clientIds)
    .order('changed_at', { ascending: false });
  if (error) throw error;
  for (const row of data as {
    client_id: string;
    status: ReportStatus;
    changed_at: string;
    changed_by: string;
  }[]) {
    const current = histories.get(row.client_id) ?? [];
    current.push({
      clientId: row.client_id,
      status: row.status,
      changedAt: row.changed_at,
      changedBy: row.changed_by,
    });
    histories.set(row.client_id, current);
  }
  return histories;
}

export async function isCurrentUserStaff() {
  const { data, error } = await supabase.rpc('is_staff');
  if (error) return false;
  return data === true;
}
