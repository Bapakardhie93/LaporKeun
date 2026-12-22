import { Platform } from 'react-native';
import { supabase } from '@/services/supabase';

export async function savePushToken(token: string) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return;
  const { error } = await supabase.from('push_tokens').upsert(
    {
      user_id: session.user.id,
      token,
      platform: Platform.OS,
      enabled: true,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,token' },
  );
  if (error) throw error;
}

export async function disablePushToken(token: string) {
  const { error } = await supabase
    .from('push_tokens')
    .update({ enabled: false, last_seen_at: new Date().toISOString() })
    .eq('token', token);
  if (error) throw error;
}
