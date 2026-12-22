import { supabase } from '@/services/supabase';
import type { ReportStatus } from '@/types/report';

type ReportChange = { id: string; status: ReportStatus };

function statusFromPayload(payload: { new: Record<string, unknown> }) {
  const clientId = payload.new.client_id;
  const status = payload.new.status;
  if (
    typeof clientId !== 'string' ||
    !['Baru', 'Dalam penanganan', 'Selesai'].includes(String(status))
  )
    return null;
  return { id: clientId, status: status as ReportStatus } satisfies ReportChange;
}

export function subscribeToUserReportChanges(
  userId: string,
  onChange: (change: ReportChange) => void,
) {
  const channel = supabase
    .channel(`reports:user:${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'reports',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        const change = statusFromPayload(payload as { new: Record<string, unknown> });
        if (change) onChange(change);
      },
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function subscribeToAllReportChanges(onChange: () => void) {
  const channel = supabase
    .channel('reports:staff')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'reports' },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}
