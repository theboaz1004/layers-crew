// 1분마다 불려서, 보낼 알림(출퇴근 깜빡함·가입 신청·요청 결과·중요 공지)을 휴대폰으로 보낸다.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import webpush from 'npm:web-push@3.6.7';

const SITE = 'https://theboaz1004.github.io/layers-crew/';
webpush.setVapidDetails(SITE, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });

type Item = { staff_id: string; title: string; body: string; url: string };
type Sub = { id: string; staff_id: string; endpoint: string; p256dh: string; auth: string };

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return json({ error: 'forbidden' }, 403);
  const { data, error } = await db.rpc('take_pushes');
  if (error) return json({ error: error.message }, 500);
  const items = (data ?? []) as Item[];
  if (!items.length) return json({ items: 0 });
  const { data: subRows, error: e2 } = await db.from('push_subscriptions').select('*').in('staff_id', [...new Set(items.map((i) => i.staff_id))]);
  if (e2) return json({ error: e2.message }, 500);
  const subs = (subRows ?? []) as Sub[];
  let sent = 0, gone = 0, failed = 0; const errs: string[] = [];
  await Promise.all(items.flatMap((it) => subs.filter((s) => s.staff_id === it.staff_id).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title: it.title, body: it.body, url: it.url }), { TTL: 3600, urgency: 'high' });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) { gone++; await db.from('push_subscriptions').delete().eq('id', s.id); }
      else { failed++; errs.push(String(code ?? (e as Error).message).slice(0, 120)); }
    }
  })));
  return json({ items: items.length, sent, gone, failed, errs });
});
