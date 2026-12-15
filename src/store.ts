import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import * as D from './data/seed';
import type { Loc } from './lib/geo';
import { stamp, today, nowMin, addDays, parse, ymd, LIVE } from './lib/time';

export type Who = { role: 'staff' | 'manager' | 'owner' | 'guest'; staffId: string };

interface Data {
  who: Who;
  staff: D.Staff[]; shifts: D.Shift[]; att: D.Att[]; reqs: D.Req[];
  tpls: D.CheckTpl[]; runs: Record<string, Record<string, D.CheckDone>>; // key: date|tplId
  notes: D.Note[]; notices: D.Notice[];
  recipes: D.Recipe[]; guides: D.Guide[]; vendors: D.Vendor[];
  stages: D.Stage[]; training: Record<string, Record<string, { at: string; by: string }>>;
  sales: Record<string, number>; ideas: D.Idea[];
  settings: D.Settings; setupDone: boolean; shiftTypes: D.ShiftType[];
  fixes: D.Fix[]; published: Record<string, string>; discounts: D.Discount[]; // 근무표를 직원에게 알린 주 (월요일 → 알린 때)
}
interface Actions {
  login: (w: Who) => void;
  join: (p: { name: string; phone: string; consentLoc: boolean }) => string;
  approve: (id: string, role: D.Role, wage: number) => void;
  reject: (id: string) => void;
  retire: (id: string) => void;
  resetPw: (id: string) => string | Promise<string>;
  updateStaff: (s: D.Staff) => void;
  punch: (staffId: string, kind: 'in' | 'out', loc: Loc) => void;
  editAtt: (staffId: string, date: string, v: { in?: number; out?: number }, reason: string) => void;
  setShift: (s: D.Shift) => void; removeShift: (id: string) => void; copyWeek: (fromMon: string, toMon: string) => number;
  addReq: (r: Omit<D.Req, 'id' | 'status' | 'createdAt'>) => void; decideReq: (id: string, st: '승인' | '반려') => void;
  checkItem: (tplId: string, itemId: string, by: string, photo?: boolean) => void;
  setTpl: (t: D.CheckTpl) => void;
  addNote: (by: string, text: string) => void; readNote: (id: string, by: string) => void;
  addNotice: (n: Omit<D.Notice, 'id' | 'readBy' | 'date'>) => void; readNotice: (id: string, by: string) => void;
  toggleStage: (staffId: string, stageId: string, by: string) => void;
  setSales: (date: string, v: number) => void;
  addIdea: (i: Omit<D.Idea, 'id' | 'likes' | 'adopted' | 'at'>) => void; likeIdea: (id: string, by: string) => void; adoptIdea: (id: string) => void;
  addRecipe: (r: Omit<D.Recipe, 'id'>) => void;
  setSettings: (p: Partial<D.Settings>) => void; finishSetup: () => void | Promise<void>; setShiftTypes: (t: D.ShiftType[]) => void;
  addFix: (f: Omit<D.Fix, 'id' | 'status' | 'createdAt'>) => void; cancelFix: (id: string) => void; decideFix: (id: string, st: '승인' | '반려') => void;
  publishWeek: (monday: string) => number | Promise<number>;
  resetDemo: () => void;
}

const fresh = (): Data => {
  const shifts = D.seedShifts();
  const sales: Record<string, number> = {};
  let r = 7; const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
  for (let i = 1; i <= 14; i++) { const d = parse('2026-12-15'); d.setDate(i); const w = d.getDay(); sales[ymd(d)] = Math.round((1050000 + rnd() * 450000) * (w === 0 || w === 6 ? 1.35 : 1) / 1000) * 1000; }
  return {
    who: { role: 'guest', staffId: '' },
    staff: D.STAFF, shifts, att: D.seedAttendance(shifts), reqs: D.REQUESTS,
    tpls: D.CHECK_TPL,
    runs: { [`2026-12-15|open`]: { o1: { by: 's4', at: '07:58' }, o2: { by: 's4', at: '08:01', photo: true }, o3: { by: 's1', at: '08:05' }, o4: { by: 's4', at: '08:20' }, o5: { by: 's1', at: '08:52' }, o6: { by: 's4', at: '08:58' } },
      [`2026-12-14|close`]: { c1: { by: 's6', at: '21:02', photo: true }, c2: { by: 's6', at: '21:05' }, c3: { by: 's3', at: '21:09' }, c4: { by: 's6', at: '21:12', photo: true }, c6: { by: 's6', at: '21:15' } } },
    notes: D.NOTES, notices: D.NOTICES, recipes: D.RECIPES, guides: D.GUIDES, vendors: D.VENDORS,
    stages: D.STAGES, training: D.TRAINING, sales, ideas: D.IDEAS,
    settings: { storeName: '레이어스', address: '호수공원 앞 (체험판 주소)', lat: 37.5665, lng: 126.978, radius: 100, locCheck: true,
      remindIn: [-5, 0, 5], remindOut: [0, 5], escalate: true, showHours: true, showPay: false, aiIdeas: true, laborTarget: 0.3,
      minStaff: [3, 3, 3, 3, 3, 4, 4], closedDays: [], reqDeadline: 20, demoLoc: 'store', joinCode: 'LYR-7K2Q' },
    setupDone: true, shiftTypes: D.SHIFT_TYPES, fixes: [], published: {}, discounts: D.DISCOUNTS,
  };
};
const empty = (): Data => ({
  who: { role: 'guest', staffId: '' }, staff: [], shifts: [], att: [], reqs: [], tpls: [], runs: {}, notes: [], notices: [], recipes: [], guides: [], vendors: [],
  stages: [], training: {}, sales: {}, ideas: [],
  settings: { storeName: '레이어스', address: '', lat: 0, lng: 0, radius: 100, locCheck: true, remindIn: [-5, 0, 5], remindOut: [0, 5], escalate: true, showHours: true, showPay: false, aiIdeas: false, laborTarget: 0.3, minStaff: [3, 3, 3, 3, 3, 4, 4], closedDays: [6], reqDeadline: 20, demoLoc: 'real', joinCode: '' },
  setupDone: true, shiftTypes: [], fixes: [], published: {}, discounts: [],
});
const uid = (p: string) => p + Math.random().toString(36).slice(2, 8);
const safeStorage = createJSONStorage(() => {
  try { const k = '__t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; }
  catch { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; }
});

export const useStore = create<Data & Actions>()(persist((set, get) => ({
  ...(LIVE ? empty() : fresh()),
  login: (who) => set({ who }),
  join: ({ name, phone, consentLoc }) => {
    const id = uid('s');
    const used = new Set(get().staff.map((s) => s.color));
    const color = D.COLORS.find((c) => !used.has(c)) ?? D.COLORS[get().staff.length % D.COLORS.length];
    set((s) => ({ staff: [...s.staff, { id, name, phone, role: 'part', wage: 10320, color, status: 'pending', joinedAt: '', appliedAt: stamp(), consentLoc }] }));
    return id;
  },
  approve: (id, role, wage) => set((s) => ({ staff: s.staff.map((x) => x.id === id ? { ...x, status: 'active', role, wage, joinedAt: today() } : x) })),
  reject: (id) => set((s) => ({ staff: s.staff.filter((x) => x.id !== id) })),
  retire: (id) => set((s) => ({ staff: s.staff.map((x) => x.id === id ? { ...x, status: 'retired', retiredAt: today() } : x), shifts: s.shifts.filter((x) => !(x.staffId === id && x.date > today())) })),
  resetPw: (id) => { const pw = String(Math.floor(100000 + Math.random() * 900000)); set((s) => ({ staff: s.staff.map((x) => x.id === id ? { ...x, tempPw: pw } : x) })); return pw; },
  updateStaff: (st) => set((s) => ({ staff: s.staff.map((x) => x.id === st.id ? st : x) })),
  punch: (staffId, kind, loc) => set((s) => {
    const d = today(), t = nowMin();
    const ex = s.att.find((a) => a.staffId === staffId && a.date === d);
    if (ex) return { att: s.att.map((a) => a === ex ? { ...a, [kind]: { t, loc } } : a) };
    return { att: [...s.att, { staffId, date: d, edits: [], [kind]: { t, loc } }] };
  }),
  editAtt: (staffId, date, v, reason) => set((s) => {
    const by = s.who.staffId || 's1';
    const ex = s.att.find((a) => a.staffId === staffId && a.date === date);
    const mk = (t?: number, old?: D.Punch): D.Punch | undefined => t == null ? undefined : { t, loc: old?.loc ?? { kind: 'unknown' } };
    if (!ex) return { att: [...s.att, { staffId, date, in: mk(v.in), out: mk(v.out), edits: [{ by, at: stamp(), reason, before: {} }] }] };
    return { att: s.att.map((a) => a === ex ? { ...a, in: mk(v.in, a.in), out: mk(v.out, a.out), edits: [...a.edits, { by, at: stamp(), reason, before: { in: a.in?.t, out: a.out?.t } }] } : a) };
  }),
  setShift: (sh) => set((s) => ({ shifts: s.shifts.some((x) => x.id === sh.id) ? s.shifts.map((x) => x.id === sh.id ? sh : x) : [...s.shifts, sh] })),
  removeShift: (id) => set((s) => ({ shifts: s.shifts.filter((x) => x.id !== id) })),
  copyWeek: (fromMon, toMon) => {
    const s = get(); let n = 0; const add: D.Shift[] = [];
    for (let i = 0; i < 7; i++) {
      const fd = ymd(addDays(parse(fromMon), i)), td = ymd(addDays(parse(toMon), i));
      for (const sh of s.shifts.filter((x) => x.date === fd)) {
        if (s.shifts.some((x) => x.staffId === sh.staffId && x.date === td)) continue;
        if (s.staff.find((p) => p.id === sh.staffId)?.status !== 'active') continue;
        add.push({ ...sh, id: `${sh.staffId}-${td}`, date: td }); n++;
      }
    }
    set({ shifts: [...s.shifts, ...add] }); return n;
  },
  addReq: (r) => set((s) => ({ reqs: [{ ...r, id: uid('r'), status: '대기', createdAt: today() }, ...s.reqs] })),
  decideReq: (id, st) => set((s) => {
    const r = s.reqs.find((x) => x.id === id);
    const shifts = st === '승인' && r && r.type === '휴무' ? s.shifts.filter((x) => !(x.staffId === r.staffId && x.date === r.date)) : s.shifts;
    return { reqs: s.reqs.map((x) => x.id === id ? { ...x, status: st } : x), shifts };
  }),
  checkItem: (tplId, itemId, by, photo) => set((s) => {
    const key = `${today()}|${tplId}`; const run = { ...(s.runs[key] ?? {}) };
    if (run[itemId]) delete run[itemId]; else { const t = nowMin(); run[itemId] = { by, at: `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, photo }; }
    return { runs: { ...s.runs, [key]: run } };
  }),
  setTpl: (t) => set((s) => ({ tpls: s.tpls.map((x) => x.id === t.id ? t : x) })),
  addNote: (by, text) => set((s) => ({ notes: [{ id: uid('n'), by, at: stamp(), text, readBy: [by] }, ...s.notes] })),
  readNote: (id, by) => set((s) => ({ notes: s.notes.map((n) => n.id === id && !n.readBy.includes(by) ? { ...n, readBy: [...n.readBy, by] } : n) })),
  addNotice: (n) => set((s) => ({ notices: [{ ...n, id: uid('a'), date: today(), readBy: [n.by] }, ...s.notices] })),
  readNotice: (id, by) => set((s) => ({ notices: s.notices.map((n) => n.id === id && !n.readBy.includes(by) ? { ...n, readBy: [...n.readBy, by] } : n) })),
  toggleStage: (staffId, stageId, by) => set((s) => {
    const m = { ...(s.training[staffId] ?? {}) };
    if (m[stageId]) delete m[stageId]; else m[stageId] = { at: today(), by };
    return { training: { ...s.training, [staffId]: m } };
  }),
  setSales: (date, v) => set((s) => ({ sales: { ...s.sales, [date]: v } })),
  addIdea: (i) => set((s) => ({ ideas: [{ ...i, id: uid('d'), at: today(), likes: [], adopted: false }, ...s.ideas] })),
  likeIdea: (id, by) => set((s) => ({ ideas: s.ideas.map((x) => x.id !== id ? x : { ...x, likes: x.likes.includes(by) ? x.likes.filter((l) => l !== by) : [...x.likes, by] }) })),
  adoptIdea: (id) => set((s) => {
    const idea = s.ideas.find((x) => x.id === id);
    const recipes = idea && idea.kind === '메뉴' && !idea.adopted
      ? [...s.recipes, { id: uid('rc'), name: idea.title, category: '시험 메뉴', yield: '1인분', tone: '#c8b27a', ingredients: [] as Array<[string, string]>, steps: ['재료와 순서를 채워 주세요'], tip: `직원 아이디어에서 채택: ${idea.body}` }] : s.recipes;
    return { ideas: s.ideas.map((x) => x.id === id ? { ...x, adopted: true } : x), recipes };
  }),
  addRecipe: (r) => set((s) => ({ recipes: [...s.recipes, { ...r, id: uid('rc') }] })),
  setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
  finishSetup: () => { set({ setupDone: true }); },
  setShiftTypes: (t) => set({ shiftTypes: t }),
  addFix: (f) => set((s) => ({ fixes: [{ ...f, id: uid('f'), status: '대기', createdAt: today() }, ...s.fixes] })),
  cancelFix: (id) => set((s) => ({ fixes: s.fixes.filter((x) => x.id !== id) })),
  decideFix: (id, st) => {
    const f = get().fixes.find((x) => x.id === id); if (!f) return;
    set((s) => ({ fixes: s.fixes.map((x) => x.id === id ? { ...x, status: st } : x) }));
    if (st === '승인') { const a = get().att.find((x) => x.staffId === f.staffId && x.date === f.date); get().editAtt(f.staffId, f.date, { in: f.in ?? a?.in?.t, out: f.out ?? a?.out?.t }, `직원 요청${f.memo ? ': ' + f.memo : ''}`); }
  },
  publishWeek: (monday) => { set((s) => ({ published: { ...s.published, [monday]: stamp() } })); return get().staff.filter((p) => p.status === 'active' && get().shifts.some((x) => x.staffId === p.id && x.date >= monday && x.date <= ymd(addDays(parse(monday), 6)))).length; },
  resetDemo: () => set({ ...fresh() }),
}), LIVE
  ? { name: 'layers-crew-live', storage: safeStorage, partialize: () => ({}) } // 실제 모드: 휴대폰에 직원 정보를 남기지 않는다
  : { name: 'layers-crew-demo-v1', storage: safeStorage, version: 3, migrate: () => fresh() as unknown as Data & Actions }));

export const useToast = create<{ msg: string | null; show: (m: string) => void }>((set) => ({
  msg: null, show: (m) => { set({ msg: m }); setTimeout(() => set({ msg: null }), 2200); },
}));
