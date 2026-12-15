// 서버(Supabase) ↔ 화면 데이터 변환
import { supa, phoneEmail } from './supa';
import * as D from '../data/seed';
import { addDays, now, ymd, hm, toMin } from './time';
import type { Loc } from './geo';

const db = () => { if (!supa) throw new Error('not live'); return supa; };
const must = <T,>(r: { data: T | null; error: unknown }) => { if (r.error) throw r.error; return r.data as T; };
const tmin = (t: string) => toMin(t.slice(0, 5));                 // '09:30:00' → 570
const tstr = (m: number) => hm(m) + ':00';
const localMin = (iso: string) => { const d = new Date(iso); return d.getHours() * 60 + d.getMinutes(); };
const isoAt = (date: string, min: number) => { const [y, mo, d] = date.split('-').map(Number); return new Date(y, mo - 1, d, Math.floor(min / 60), min % 60).toISOString(); };
const loc = (kind: string | null, dist: number | null): Loc => ({ kind: (kind as Loc['kind']) ?? 'unknown', dist: dist ?? undefined });

export interface Me { id: string; name: string; role: D.Role; status: D.Status; isAdmin: boolean; mustChangePw: boolean }
export interface Live { news: D.News[]; aiIdea: { date: string; title: string; body: string; uses: string[] } | null }

export async function fetchMe(): Promise<Me | null> {
  const u = (await db().auth.getUser()).data.user; if (!u) return null;
  const p = must(await db().from('profiles').select('id,name,role,status,is_admin,must_change_pw').eq('id', u.id).maybeSingle()) as Record<string, unknown> | null;
  if (!p) return null;
  return { id: p.id as string, name: p.name as string, role: p.role as D.Role, status: p.status as D.Status, isAdmin: !!p.is_admin, mustChangePw: !!p.must_change_pw };
}

/** 로그인한 사람이 볼 수 있는 것만 모두 가져온다 (권한은 서버가 거른다) */
export async function loadAll(me: Me) {
  const mgr = me.role === 'manager' || me.isAdmin;
  const from = ymd(addDays(now(), -60)), to = ymd(addDays(now(), 45));
  const q = db();
  const [st, people, pay, types, shifts, att, edits, rems, reqs, tpls, items, done, notes, nreads, notices, noreads, recipes, guides, vendors, stages, prog, salesR, ideas, likes, news, ai, fixesR, pubR, discR] = await Promise.all([
    q.from('settings').select('*').single(),
    mgr ? q.from('profiles').select('*').order('applied_at') : Promise.all([q.from('crew').select('*'), q.from('profiles').select('*').eq('id', me.id)]).then(([a, b]) => ({ data: [...(must(b) as object[]), ...(must(a) as Array<{ id: string }>).filter((x) => x.id !== me.id)], error: null })),
    mgr ? q.from('staff_pay').select('*') : q.from('staff_pay').select('*').eq('staff_id', me.id),
    q.from('shift_types').select('*').order('sort'),
    q.from('shifts').select('*').gte('date', from).lte('date', to),
    q.from('attendance').select('*').gte('date', from),
    q.from('attendance_edits').select('*'),
    q.from('reminders').select('*').gte('date', from),
    q.from('requests').select('*').order('created_at', { ascending: false }),
    q.from('checklist_templates').select('*').order('sort'),
    q.from('checklist_items').select('*').eq('active', true).order('sort'),
    q.from('checklist_done').select('*').gte('date', ymd(addDays(now(), -2))),
    q.from('notes').select('*').order('created_at', { ascending: false }).limit(40),
    q.from('note_reads').select('*'),
    q.from('notices').select('*').order('created_at', { ascending: false }).limit(30),
    q.from('notice_reads').select('*'),
    q.from('recipes').select('*').order('created_at'),
    q.from('guides').select('*').order('sort'),
    q.from('vendors').select('*').order('name'),
    q.from('training_stages').select('*').order('sort'),
    q.from('training_progress').select('*'),
    mgr ? q.from('sales_daily').select('*').gte('date', ymd(addDays(now(), -70))) : Promise.resolve({ data: [], error: null }),
    q.from('ideas').select('*').order('created_at', { ascending: false }),
    q.from('idea_likes').select('*'),
    q.from('news_items').select('*').order('published_at', { ascending: false }).limit(20),
    q.from('ai_ideas').select('*').order('date', { ascending: false }).limit(1),
    q.from('att_fix').select('*').gte('date', from).order('created_at', { ascending: false }),
    q.from('roster_published').select('*').gte('week', ymd(addDays(now(), -21))),
    q.from('discount_rules').select('*').order('sort'),
  ]);
  type R = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const S = must(st) as R;
  const payMap = new Map((must(pay) as R[]).map((p) => [p.staff_id, p.wage as number]));
  const staff: D.Staff[] = (must(people) as R[]).map((p) => ({
    id: p.id, name: p.name, phone: p.phone ? String(p.phone).replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3') : '', role: p.role, wage: payMap.get(p.id) ?? 0, color: p.color, status: p.is_admin && p.status === 'active' ? 'system' : p.status,
    joinedAt: p.joined_at ?? '', appliedAt: p.applied_at ? String(p.applied_at).slice(0, 16).replace('T', ' ') : undefined,
    healthCert: p.health_cert ?? undefined, contract: p.contract_end ?? undefined, probationEnd: p.probation_end ?? undefined, retiredAt: p.retired_at ?? undefined, consentLoc: true,
  }));
  const remByAtt = new Map<string, string[]>();
  for (const r of must(rems) as R[]) {
    const k = `${r.staff_id}|${r.date}`; const label = `${String(new Date(r.sent_at).getHours()).padStart(2, '0')}:${String(new Date(r.sent_at).getMinutes()).padStart(2, '0')} ${r.kind.startsWith('manager') ? '점장에게 알림' : r.kind === 'in' ? '출근 알림' : '퇴근 알림'}`;
    remByAtt.set(k, [...(remByAtt.get(k) ?? []), label]);
  }
  const editRows = must(edits) as R[];
  const attRows = must(att) as R[];
  const attendance: D.Att[] = attRows.map((a) => ({
    staffId: a.staff_id, date: a.date,
    in: a.in_at ? { t: localMin(a.in_at), loc: loc(a.in_loc, a.in_dist) } : undefined,
    out: a.out_at ? { t: localMin(a.out_at), loc: loc(a.out_loc, a.out_dist) } : undefined,
    edits: editRows.filter((e) => e.attendance_id === a.id).map((e) => ({ by: e.edited_by, at: String(e.edited_at).slice(0, 16).replace('T', ' '), reason: e.reason, before: { in: e.before_in ? localMin(e.before_in) : undefined, out: e.before_out ? localMin(e.before_out) : undefined } })),
    reminded: remByAtt.get(`${a.staff_id}|${a.date}`),
  }));
  for (const [k, v] of remByAtt) { const [sid, d] = k.split('|'); if (!attendance.some((a) => a.staffId === sid && a.date === d)) attendance.push({ staffId: sid, date: d, edits: [], reminded: v }); }
  const itemRows = must(items) as R[];
  const runs: Record<string, Record<string, D.CheckDone>> = {};
  for (const d of must(done) as R[]) {
    const it = itemRows.find((i) => i.id === d.item_id); if (!it) continue;
    const key = `${d.date}|${it.template_id}`; (runs[key] ||= {})[d.item_id] = { by: d.done_by, at: hm(localMin(d.done_at)), photo: !!d.photo_path };
  }
  const nr = must(nreads) as R[], or = must(noreads) as R[], lk = must(likes) as R[];
  const training: Record<string, Record<string, { at: string; by: string }>> = {};
  for (const t of must(prog) as R[]) (training[t.staff_id] ||= {})[t.stage_id] = { at: t.passed_at, by: t.passed_by };
  const sales: Record<string, number> = {}; for (const r of must(salesR) as R[]) sales[r.date] = Number(r.amount);
  const aiRow = (must(ai) as R[])[0];
  return {
    settings: {
      storeName: S.store_name, address: S.address, lat: S.lat ?? 0, lng: S.lng ?? 0, radius: S.radius, locCheck: S.loc_check,
      remindIn: S.remind_in, remindOut: S.remind_out, escalate: S.escalate, showHours: S.show_hours, showPay: S.show_pay, aiIdeas: S.ai_ideas,
      laborTarget: Number(S.labor_target), minStaff: S.min_staff, closedDays: S.closed_days ?? [6], reqDeadline: S.req_deadline ?? 20, demoLoc: 'real', joinCode: S.join_code,
    } as D.Settings,
    setupDone: !!S.setup_done,
    staff,
    shiftTypes: (must(types) as R[]).map((t) => ({ id: t.id, name: t.name, start: t.start_time.slice(0, 5), end: t.end_time.slice(0, 5), brk: t.brk })),
    shifts: (must(shifts) as R[]).map((s) => ({ id: s.id, staffId: s.staff_id, date: s.date, start: tmin(s.start_time), end: tmin(s.end_time), brk: s.brk, position: s.position })),
    att: attendance,
    reqs: (must(reqs) as R[]).map((r) => ({ id: r.id, staffId: r.staff_id, type: r.type, date: r.date, memo: r.memo, status: r.status, createdAt: String(r.created_at).slice(0, 10) })),
    tpls: (must(tpls) as R[]).map((t) => ({ id: t.id, name: t.name, when: t.when_text, items: itemRows.filter((i) => i.template_id === t.id).map((i) => ({ id: i.id, text: i.text, photo: i.photo })) })),
    runs,
    notes: (must(notes) as R[]).map((n) => ({ id: n.id, by: n.author, at: String(n.created_at).slice(0, 16).replace('T', ' '), text: n.body, readBy: [n.author, ...nr.filter((r) => r.note_id === n.id).map((r) => r.staff_id)] })),
    notices: (must(notices) as R[]).map((n) => ({ id: n.id, by: n.author, date: String(n.created_at).slice(0, 10), title: n.title, body: n.body, important: n.important, readBy: [n.author, ...or.filter((r) => r.notice_id === n.id).map((r) => r.staff_id)] })),
    recipes: (must(recipes) as R[]).map((r, i) => ({ id: r.id, name: r.name, category: r.category, yield: r.yield, ingredients: r.ingredients, steps: r.steps, tip: r.tip ?? undefined, tone: ['#e88a9a', '#9cbf6b', '#e3c08a', '#8a6a52', '#c8b27a'][i % 5] })),
    guides: (must(guides) as R[]).map((g) => ({ id: g.id, title: g.title, steps: g.steps })),
    vendors: (must(vendors) as R[]).map((v) => ({ id: v.id, name: v.name, phone: v.phone, items: v.items, orderDays: v.delivery_days })),
    stages: (must(stages) as R[]).map((s) => ({ id: s.id, group: s.grp, name: s.name })),
    training, sales,
    discounts: (must(discR) as R[]).map((d) => ({ id: d.id, grp: d.grp, target: d.target, places: d.places, benefit: d.benefit, cond: d.cond })) as D.Discount[],
    fixes: (must(fixesR) as R[]).map((f) => ({ id: f.id, staffId: f.staff_id, date: f.date, in: f.new_in ? tmin(f.new_in) : undefined, out: f.new_out ? tmin(f.new_out) : undefined, memo: f.memo, status: f.status, createdAt: String(f.created_at).slice(0, 10) })) as D.Fix[],
    published: Object.fromEntries((must(pubR) as R[]).map((p) => { const d = new Date(p.published_at); return [p.week, `${d.getMonth() + 1}.${d.getDate()} ${hm(d.getHours() * 60 + d.getMinutes())}`]; })),
    ideas: (must(ideas) as R[]).map((i) => ({ id: i.id, by: i.author, at: String(i.created_at).slice(0, 10), kind: i.kind, title: i.title, body: i.body, adopted: i.adopted, likes: lk.filter((l) => l.idea_id === i.id).map((l) => l.staff_id) })),
    live: {
      news: (must(news) as R[]).map((n) => ({ id: n.id, source: n.source, date: String(n.published_at).slice(0, 10), title: n.title, summary: n.summary, url: n.url })),
      aiIdea: aiRow ? { date: aiRow.date, title: aiRow.title, body: aiRow.body, uses: aiRow.uses } : null,
    } as Live,
  };
}

// ───────── 쓰기 ─────────
export const api = {
  async signUp(p: { name: string; phone: string; password: string; code: string; consentLoc: boolean }) {
    const r = await db().auth.signUp({ email: phoneEmail(p.phone), password: p.password, options: { data: { name: p.name, phone: p.phone, join_code: p.code, consent_privacy: true, consent_location: p.consentLoc } } });
    if (r.error) throw r.error;
  },
  async signIn(phone: string, password: string) { const r = await db().auth.signInWithPassword({ email: phoneEmail(phone), password }); if (r.error) throw r.error; },
  async signOut() { await db().auth.signOut(); },
  async changePassword(pw: string) { const r = await db().auth.updateUser({ password: pw }); if (r.error) throw r.error; must(await db().rpc('password_changed')); },
  async joinInfo(code: string) { return must(await db().rpc('join_info', { code })) as string | null; },
  rpc: async (fn: string, args?: Record<string, unknown>) => must(await db().rpc(fn, args)),
  async punch(kind: 'in' | 'out', pos: { lat: number; lng: number; acc: number } | null) {
    const rows = must(await db().rpc('punch', { kind, lat: pos?.lat ?? null, lng: pos?.lng ?? null, accuracy: pos?.acc ?? null })) as Array<{ loc: string; dist: number | null }>;
    return loc(rows[0]?.loc ?? 'unknown', rows[0]?.dist ?? null);
  },
  editAtt: (staff: string, day: string, v: { in?: number; out?: number }, reason: string) =>
    api.rpc('edit_attendance', { staff, day, new_in: v.in != null ? isoAt(day, v.in) : null, new_out: v.out != null ? isoAt(day, v.out) : null, reason }),
  async upsertShift(s: D.Shift) { must(await db().from('shifts').upsert({ staff_id: s.staffId, date: s.date, start_time: tstr(s.start), end_time: tstr(s.end), brk: s.brk, position: s.position }, { onConflict: 'staff_id,date' })); },
  async deleteShift(staffId: string, date: string) { must(await db().from('shifts').delete().eq('staff_id', staffId).eq('date', date)); },
  async insert(table: string, row: Record<string, unknown>) { must(await db().from(table).insert(row)); },
  async upsert(table: string, row: Record<string, unknown>, onConflict?: string) { must(await db().from(table).upsert(row, onConflict ? { onConflict } : undefined)); },
  async update(table: string, patch: Record<string, unknown>, match: Record<string, unknown>) { must(await db().from(table).update(patch).match(match)); },
  async remove(table: string, match: Record<string, unknown>) { must(await db().from(table).delete().match(match)); },
  async saveTpl(t: D.CheckTpl, prev?: D.CheckTpl) {
    const keep = new Set(t.items.map((i) => i.id));
    for (const old of prev?.items ?? []) if (!keep.has(old.id)) must(await db().from('checklist_items').update({ active: false }).eq('id', old.id));
    for (const [i, it] of t.items.entries()) {
      if (prev?.items.some((x) => x.id === it.id)) must(await db().from('checklist_items').update({ text: it.text, photo: it.photo, sort: i }).eq('id', it.id));
      else must(await db().from('checklist_items').insert({ template_id: t.id, text: it.text, photo: it.photo, sort: i }));
    }
  },
  /** 노무사용 월별 출퇴근 기록 (화면에 없는 지난 달도 서버에서 바로 읽는다) */
  async monthRecords(month: string) {
    const [y, m] = month.split('-').map(Number);
    const from = `${month}-01`, to = ymd(new Date(y, m, 0));
    const [att, shifts] = await Promise.all([
      db().from('attendance').select('*').gte('date', from).lte('date', to),
      db().from('shifts').select('*').gte('date', from).lte('date', to),
    ]);
    type R = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const rows = must(att) as R[];
    const ids = rows.map((a) => a.id);
    const edits = ids.length ? must(await db().from('attendance_edits').select('*').in('attendance_id', ids)) as R[] : [];
    return {
      att: rows.map((a) => ({
        staffId: a.staff_id, date: a.date,
        in: a.in_at ? { t: localMin(a.in_at), loc: loc(a.in_loc, a.in_dist) } : undefined,
        out: a.out_at ? { t: localMin(a.out_at), loc: loc(a.out_loc, a.out_dist) } : undefined,
        edits: edits.filter((e) => e.attendance_id === a.id).map((e) => ({ by: e.edited_by, at: String(e.edited_at).slice(0, 16).replace('T', ' '), reason: e.reason, before: { in: e.before_in ? localMin(e.before_in) : undefined, out: e.before_out ? localMin(e.before_out) : undefined } })),
      })) as D.Att[],
      shifts: (must(shifts) as R[]).map((s) => ({ id: s.id, staffId: s.staff_id, date: s.date, start: tmin(s.start_time), end: tmin(s.end_time), brk: s.brk, position: s.position })) as D.Shift[],
    };
  },
  async saveShiftTypes(types: D.ShiftType[]) {
    must(await db().from('shift_types').delete().not('id', 'is', null));
    if (types.length) must(await db().from('shift_types').insert(types.map((t, i) => ({ name: t.name, start_time: t.start, end_time: t.end, brk: t.brk, sort: i }))));
  },
  settingsPatch(p: Partial<D.Settings>) {
    const m: Record<string, unknown> = {};
    const map: Record<string, string> = { storeName: 'store_name', address: 'address', lat: 'lat', lng: 'lng', radius: 'radius', locCheck: 'loc_check', remindIn: 'remind_in', remindOut: 'remind_out', escalate: 'escalate', showHours: 'show_hours', showPay: 'show_pay', aiIdeas: 'ai_ideas', laborTarget: 'labor_target', minStaff: 'min_staff', closedDays: 'closed_days', reqDeadline: 'req_deadline', joinCode: 'join_code' };
    for (const [k, v] of Object.entries(p)) if (map[k]) m[map[k]] = v;
    return m;
  },
};

/** 버튼을 누른 순간 위치를 받는다 (6초 안에 못 받으면 위치 없이 기록) */
export function currentPos(): Promise<{ lat: number; lng: number; acc: number } | null> {
  return new Promise((res) => {
    if (!navigator.geolocation) return res(null);
    const t = setTimeout(() => res(null), 6000);
    navigator.geolocation.getCurrentPosition((p) => { clearTimeout(t); res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }); }, () => { clearTimeout(t); res(null); }, { enableHighAccuracy: true, timeout: 5500, maximumAge: 20000 });
  });
}
