import type { Att, Shift, Staff, Settings } from '../data/seed';
import { today, nowMin, hm, parse, daysBetween } from './time';

export type Flag = '예정' | '출근 전' | '미출근' | '근무 중' | '퇴근' | '지각' | '조퇴' | '퇴근 미기록' | '근무 없음';
export function flagOf(sh: Shift | undefined, a: Att | undefined): Flag {
  const d = today(), t = nowMin();
  if (!sh) return a?.in ? (a.out ? '퇴근' : '근무 중') : '근무 없음';
  if (sh.date > d) return '예정';
  if (!a?.in) { if (sh.date < d) return '미출근'; return t < sh.start ? '출근 전' : '미출근'; }
  if (!a.out) { if (sh.date < d || t > sh.end + 60) return '퇴근 미기록'; return a.in.t > sh.start + 5 ? '지각' : '근무 중'; }
  if (a.in.t > sh.start + 5) return '지각';
  if (a.out.t < sh.end - 10) return '조퇴';
  return '퇴근';
}
export const lateMin = (sh: Shift, a?: Att) => (a?.in ? Math.max(0, a.in.t - sh.start) : 0);
export const flagTone = (f: Flag): 'good' | 'warn' | 'bad' | 'muted' | 'brand' =>
  f === '근무 중' || f === '퇴근' ? 'good' : f === '지각' || f === '조퇴' ? 'warn' : f === '미출근' || f === '퇴근 미기록' ? 'bad' : f === '출근 전' ? 'brand' : 'muted';

export function worked(sh: Shift | undefined, a: Att | undefined) {
  if (!a?.in || !a.out) return 0;
  return Math.max(0, a.out.t - a.in.t - (sh?.brk ?? 0));
}
export function monthHours(staffId: string, shifts: Shift[], att: Att[], month: string) {
  let min = 0, days = 0;
  for (const a of att) {
    if (a.staffId !== staffId || !a.date.startsWith(month)) continue;
    const sh = shifts.find((s) => s.staffId === staffId && s.date === a.date);
    const w = worked(sh, a); if (w > 0) { min += w; days++; }
  }
  return { min, days };
}
export function weekPlanned(staffId: string, shifts: Shift[], mon: string) {
  const end = new Date(parse(mon)); end.setDate(end.getDate() + 6);
  const e = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
  return shifts.filter((s) => s.staffId === staffId && s.date >= mon && s.date <= e).reduce((m, s) => m + (s.end - s.start - s.brk), 0);
}
export function pay(st: Staff, minutes: number) { return st.role === 'part' ? (minutes / 60) * st.wage : st.wage; }

export function docAlerts(staff: Staff[]) {
  const d = today(); const out: Array<{ s: Staff; kind: string; date: string; days: number }> = [];
  for (const s of staff) {
    if (s.status !== 'active') continue;
    if (!s.healthCert) out.push({ s, kind: '보건증 미등록', date: '', days: -999 });
    for (const [kind, date] of [['보건증', s.healthCert], ['근로계약서', s.contract], ['수습 종료', s.probationEnd]] as const) {
      if (!date) continue; const n = daysBetween(d, date); if (n <= 30) out.push({ s, kind, date, days: n });
    }
  }
  return out.sort((a, b) => a.days - b.days);
}

export function reminderText(set: Settings) {
  const f = (m: number, base: string) => (m < 0 ? `${base} ${-m}분 전` : m === 0 ? `${base} 정각` : `${base} ${m}분 후`);
  return { in: set.remindIn.map((m) => f(m, '시작')).join(' · '), out: set.remindOut.map((m) => f(m, '종료')).join(' · ') };
}
/** 매장 쉬는 요일인지 (설정의 0=월 … 6=일) */
export const isClosed = (set: Settings, date: string) => (set.closedDays ?? []).includes((parse(date).getDay() + 6) % 7);
export const shiftLabel = (s: Shift) => `${hm(s.start)} – ${hm(s.end)}`;

/** 이번 달 인건비 (오늘까지). 아르바이트는 실제 근무시간 × 시급, 월급제는 경과 일수만큼 나눠 계산 */
export function laborCost(staff: Staff[], shifts: Shift[], att: Att[], month: string, upto: string) {
  const [y, m] = month.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const elapsed = upto.startsWith(month) ? Number(upto.slice(8, 10)) : days;
  let cost = 0, min = 0;
  for (const p of staff) {
    if (p.status === 'pending') continue;
    const h = monthHours(p.id, shifts, att, month); min += h.min;
    cost += p.role === 'part' ? (h.min / 60) * p.wage : (p.status === 'active' ? p.wage * (elapsed / days) : 0);
  }
  return { cost, min, elapsed, days };
}
