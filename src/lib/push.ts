// 푸시 알림 켜기·끄기. 공개 키는 원래 공개용이라 코드에 둔다 (비밀 키는 서버 비밀 저장소에만 있다).
import { supa } from './supa';
import { api } from './api';

const VAPID_PUBLIC = 'BB2PVz8Y-1SzWEzZyDeu3w3enzw1yX-lmSDcgIEQgArY2wRFOY7YINBvwU9c9xNGlq7UeaDJ7jNr4CHven_625g';

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
export type PushState = 'on' | 'off' | 'denied' | 'ios-install' | 'unsupported';

const b64 = (s: string) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
const reg = () => navigator.serviceWorker.register('./sw.js', { scope: './' });

export async function pushState(): Promise<PushState> {
  if (isIOS() && !isStandalone()) return 'ios-install';
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  const r = await navigator.serviceWorker.getRegistration('./');
  return (await r?.pushManager.getSubscription()) ? 'on' : 'off';
}

async function save(sub: PushSubscription) {
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  await api.rpc('save_push', { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
}

/** 알림 켜기 (버튼을 눌렀을 때만 권한을 묻는다) */
export async function enablePush(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
  const r = await reg(); await navigator.serviceWorker.ready;
  const sub = (await r.pushManager.getSubscription()) ?? (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) }));
  await save(sub);
  return 'on';
}

/** 로그인할 때마다 이 휴대폰의 알림 주소를 지금 로그인한 사람으로 맞춘다 */
export async function syncPush() {
  try {
    if (!pushSupported() || Notification.permission !== 'granted') return;
    const r = await reg(); const sub = await r.pushManager.getSubscription();
    if (sub) await save(sub);
  } catch { /* 조용히 넘어간다 */ }
}

/** 로그아웃: 이 휴대폰으로는 더 이상 이 사람 알림이 오지 않게 */
export async function dropPush() {
  try {
    const r = await navigator.serviceWorker?.getRegistration('./'); const sub = await r?.pushManager.getSubscription();
    if (sub && supa) { await supa.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
  } catch { /* 넘어간다 */ }
}
