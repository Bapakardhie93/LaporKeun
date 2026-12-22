import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type WebhookPayload = {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  record: {
    id: string;
    user_id: string;
    client_id: string;
    title: string;
    status: string;
  };
  old_record?: { status?: string };
};

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

Deno.serve(async (request) => {
  const secret = Deno.env.get('REPORT_STATUS_WEBHOOK_SECRET');
  if (!secret || request.headers.get('x-webhook-secret') !== secret)
    return response({ error: 'unauthorized' }, 401);

  const payload = (await request.json()) as WebhookPayload;
  if (
    payload.type !== 'UPDATE' ||
    !payload.record?.user_id ||
    payload.record.status === payload.old_record?.status
  )
    return response({ skipped: true });

  const { data: tokens, error } = await supabase
    .from('push_tokens')
    .select('token')
    .eq('user_id', payload.record.user_id)
    .eq('enabled', true);
  if (error) return response({ error: error.message }, 500);
  if (!tokens?.length) return response({ sent: 0 });

  const messages = tokens.map(({ token }) => ({
    to: token,
    sound: 'default',
    title: 'Status laporan diperbarui',
    body: `${payload.record.title}: ${payload.record.status}`,
    data: { url: `/?report=${payload.record.client_id}` },
  }));
  const result = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(messages),
  });
  if (!result.ok) return response({ error: await result.text() }, 502);
  return response({ sent: messages.length });
});
