export interface Loc { kind: 'store' | 'outside' | 'unknown'; dist?: number }
export function distM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/** 버튼을 누른 순간의 위치를 매장 위치와 비교한다. 위치를 못 받으면 'unknown' */
export function locate(store: { lat: number; lng: number }, radius: number, demo: 'real' | 'store' | 'outside'): Promise<Loc> {
  if (demo === 'store') return Promise.resolve({ kind: 'store', dist: 18 });
  if (demo === 'outside') return Promise.resolve({ kind: 'outside', dist: 1240 });
  return new Promise((res) => {
    if (!navigator.geolocation) return res({ kind: 'unknown' });
    const t = setTimeout(() => res({ kind: 'unknown' }), 6000);
    navigator.geolocation.getCurrentPosition(
      (p) => { clearTimeout(t); const d = distM({ lat: p.coords.latitude, lng: p.coords.longitude }, store); res({ kind: d <= radius + Math.min(p.coords.accuracy, 80) ? 'store' : 'outside', dist: Math.round(d) }); },
      () => { clearTimeout(t); res({ kind: 'unknown' }); },
      { enableHighAccuracy: true, timeout: 5500, maximumAge: 30000 },
    );
  });
}
export const locLabel = (l?: Loc) => !l ? '' : l.kind === 'store' ? '매장' : l.kind === 'outside' ? `매장 밖 ${l.dist && l.dist >= 1000 ? (l.dist / 1000).toFixed(1) + 'km' : (l.dist ?? '?') + 'm'}` : '위치 확인 안 됨';
