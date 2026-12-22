import { supabase } from '@/services/supabase';

export type NotificationPreferences = {
  statusUpdates: boolean;
  syncFailures: boolean;
};

const defaults: NotificationPreferences = {
  statusUpdates: true,
  syncFailures: true,
};

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('status_updates, sync_failures')
    .maybeSingle();
  if (error) throw error;
  return data
    ? {
        statusUpdates: data.status_updates,
        syncFailures: data.sync_failures,
      }
    : defaults;
}

export async function saveNotificationPreferences(
  preferences: NotificationPreferences,
) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error('Sesi pengguna belum tersedia.');
  const { error } = await supabase.from('notification_preferences').upsert({
    user_id: session.user.id,
    status_updates: preferences.statusUpdates,
    sync_failures: preferences.syncFailures,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}
