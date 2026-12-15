// 실제 서버 모드: 화면은 그대로 두고, 저장 버튼이 서버로 가게 연결한다.
import { create } from 'zustand';
import { supa, errText } from './lib/supa';
import { api, loadAll, fetchMe, currentPos, type Me, type Live } from './lib/api';
import { useStore, useToast, type Who } from './store';
import * as D from './data/seed';
import { today, hm, LIVE } from './lib/time';
import { syncPush, dropPush } from './lib/push';
import type { Loc } from './lib/geo';

export const useLive = create<{ ready: boolean; me: Me | null; live: Live; preview: boolean }>(() => ({ ready: false, me: null, live: { news: [], aiIdea: null }, preview: false }));

/** 관리자가 직원 화면을 미리 볼 때 */
export function setPreview(on: boolean) { const me = useLive.getState().me; if (!me) return; useLive.setState({ preview: on }); useStore.setState({ who: { role: on ? 'staff' : 'manager', staffId: me.id } }); }

const toast = (m: string) => useToast.getState().show(m);
let reloadTimer: ReturnType<typeof setTimeout> | undefined;
let loading: Promise<void> | null = null;

/** 서버에서 다시 읽어 화면을 맞춘다 */
let again = false;
let pushSynced = false;
let draftReady = false; // 처음 설정 중: 고치던 시간대·체크리스트를 새로 읽기로 덮어쓰지 않게
export async function reload(): Promise<void> {
  if (loading) { again = true; return loading; } // 읽는 중에 또 부르면, 끝난 뒤 한 번 더 새로 읽는다
  loading = (async () => {
    try {
      const tick0 = tick;
      const me = await fetchMe();
      if (!me) { useLive.setState({ me: null, ready: true }); useStore.setState({ who: { role: 'guest', staffId: '' } }); return; }
      useLive.setState({ me });
      if (me.status !== 'active') { useLive.setState({ ready: true }); useStore.setState({ who: { role: 'guest', staffId: me.id } }); return; }
      const d = await loadAll(me);
      const fresh = !d.setupDone;
      const mgr = me.role === 'manager' || me.isAdmin;
      const asAdmin = me.isAdmin || !!(import.meta.env.VITE_E2E && (window as unknown as Record<string, unknown>).__e2eAdmin); // 자동 점검용
      const who: Who = { role: mgr && !(asAdmin && useLive.getState().preview) ? 'manager' : 'staff', staffId: me.id };
      const cur = useStore.getState();
      // 읽는 사이에 저장이 있었거나 아직 저장 중이면, 이번에 읽은 (예전) 값으로 화면을 덮지 않는다. 저장이 끝나면 다시 읽는다
      if ((busy > 0 || later.size > 0 || tick !== tick0) && useLive.getState().ready && cur.who.role !== 'guest') return;
      useStore.setState({
        ...d, who,
        // 아직 서버에 보내는 중인 설정·시간대는 화면 값을 그대로 둔다 (새로 읽은 값이 덮어쓰지 않게)
        settings: tick !== tick0 ? cur.settings : { ...d.settings, ...pendingLocal },
        // 처음 설정 전에는 견본 시간대·체크리스트를 보여 주고, "시작하기"를 누르면 저장한다
        shiftTypes: later.has('types') || typesBusy || tick !== tick0 ? cur.shiftTypes : !fresh ? d.shiftTypes : draftReady ? useStore.getState().shiftTypes : d.shiftTypes.length ? d.shiftTypes : D.SHIFT_TYPES,
        tpls: !fresh ? d.tpls : draftReady ? useStore.getState().tpls : d.tpls.length ? d.tpls : D.CHECK_TPL,
      });
      draftReady = fresh;
      useLive.setState({ live: d.live, ready: true });
      if (!pushSynced) { pushSynced = true; void syncPush(); }
    } catch (e) { toast(errText(e)); useLive.setState({ ready: true }); }
    finally { loading = null; }
    if (again) { again = false; await reload(); }
  })();
  return loading;
}
const soon = () => { clearTimeout(reloadTimer); reloadTimer = setTimeout(reload, 250); };

/** 서버에 보내고, 실패하면 알려 주고 원래대로 되돌린다 */
let busy = 0; // 지금 서버에 보내는 중인 저장 수
/** 서버에 저장하는 동안 표시 (끝나면 화면을 다시 읽는다) */
async function saving<T>(fn: () => Promise<T>): Promise<T> { tick++; busy++; try { return await fn(); } finally { busy--; tick++; soon(); } }
const send = (fn: () => Promise<unknown>) => { saving(fn).catch((e) => toast(errText(e))); };
const later = new Map<string, ReturnType<typeof setTimeout>>();
const debounce = (key: string, fn: () => Promise<unknown>, ms = 600) => { tick++; clearTimeout(later.get(key)); later.set(key, setTimeout(() => { later.delete(key); saving(fn).catch((e) => toast(errText(e))); }, ms)); };

let pendingSettings: Record<string, unknown> = {};
let pendingLocal: Partial<D.Settings> = {};
let typesBusy = 0;
let tick = 0; // 설정·시간대를 바꾸거나 저장을 마칠 때마다 1씩 (그 사이 시작한 새로 읽기는 그 부분을 덮어쓰지 않음)

/** 관리자가 직원 화면을 미리 보는 중이면 아무것도 저장하지 않는다 */
export const previewing = () => useLive.getState().preview;
const PREVIEW_MSG = '미리 보기라 저장되지 않아요';

export async function punchLive(kind: 'in' | 'out'): Promise<Loc> {
  if (previewing()) throw new Error(PREVIEW_MSG);
  const pos = useStore.getState().settings.locCheck ? await currentPos() : null;
  const loc = await api.punch(kind, pos);
  await reload();
  return loc;
}

export async function logout() { pushSynced = false; draftReady = false; await dropPush(); await api.signOut(); useLive.setState({ me: null, preview: false }); useStore.setState({ who: { role: 'guest', staffId: '' }, staff: [], shifts: [], att: [] }); }

export function initLive() {
  if (!LIVE || !supa) return;
  if (import.meta.env.VITE_E2E) Object.assign(window, { __setPreview: setPreview, __store: useStore }); // 자동 점검용 (실제 사이트에는 들어가지 않음)
  const s = useStore.getState();
  const o = { ...s };
  useStore.setState({
    login: (w) => { if (w.role === 'guest') void logout(); else o.login(w); },
    approve: (id, role) => { o.approve(id, role, 0); send(() => api.rpc('approve_staff', { staff: id, new_role: role, wage: null })); },
    reject: (id) => { o.reject(id); send(() => api.rpc('reject_staff', { staff: id })); },
    retire: (id) => { o.retire(id); send(() => api.rpc('retire_staff', { staff: id })); },
    resetPw: ((id: string) => api.rpc('reset_staff_password', { staff: id }).then((pw) => { soon(); return pw as string; })) as never,
    updateStaff: (st) => {
      o.updateStaff(st);
      debounce('staff' + st.id, async () => {
        await api.update('profiles', { name: st.name, health_cert: st.healthCert || null, contract_end: st.contract || null, probation_end: st.probationEnd || null }, { id: st.id });
        soon();
      }, 400);
    },
    punch: () => { /* 실제 모드에서는 punchLive를 쓴다 */ },
    editAtt: (staffId, date, v, reason) => { o.editAtt(staffId, date, v, reason); send(() => api.editAtt(staffId, date, v, reason)); },
    setShift: (sh) => { o.setShift(sh); send(() => api.upsertShift(sh)); },
    removeShift: (id) => {
      const sh = useStore.getState().shifts.find((x) => x.id === id) ?? (() => { const date = id.slice(-10); return { staffId: id.slice(0, -11), date }; })();
      o.removeShift(id); useStore.setState((x) => ({ shifts: x.shifts.filter((y) => !(y.staffId === sh.staffId && y.date === sh.date)) }));
      send(() => api.deleteShift(sh.staffId, sh.date));
    },
    copyWeek: (from, to) => { const n = o.copyWeek(from, to); send(() => api.rpc('copy_week', { from_monday: from, to_monday: to })); return n; },
    addReq: (r) => { o.addReq(r); send(() => api.insert('requests', { type: r.type, date: r.date, memo: r.memo })); },
    decideReq: (id, st) => { o.decideReq(id, st); send(() => api.rpc('decide_request', { req: id, decision: st })); },
    checkItem: (tplId, itemId, by, photo) => {
      const was = !!useStore.getState().runs[`${today()}|${tplId}`]?.[itemId];
      o.checkItem(tplId, itemId, by, photo);
      send(() => was ? api.remove('checklist_done', { item_id: itemId, date: today() }) : api.insert('checklist_done', { item_id: itemId, date: today(), photo_path: photo ? 'pending' : null }));
    },
    setTpl: (t) => { const prev = useStore.getState().tpls.find((x) => x.id === t.id); o.setTpl(t); send(() => api.saveTpl(t, prev)); },
    addNote: (by, text) => { o.addNote(by, text); send(() => api.insert('notes', { body: text })); },
    readNote: (id, by) => { const n = useStore.getState().notes.find((x) => x.id === id); o.readNote(id, by); if (n && !n.readBy.includes(by)) send(() => api.upsert('note_reads', { note_id: id, staff_id: by }, 'note_id,staff_id')); },
    addNotice: (n) => { o.addNotice(n); send(() => api.insert('notices', { title: n.title, body: n.body, important: n.important })); },
    readNotice: (id, by) => { const n = useStore.getState().notices.find((x) => x.id === id); o.readNotice(id, by); if (n && !n.readBy.includes(by)) send(() => api.upsert('notice_reads', { notice_id: id, staff_id: by }, 'notice_id,staff_id')); },
    toggleStage: (staffId, stageId, by) => {
      const was = !!useStore.getState().training[staffId]?.[stageId];
      o.toggleStage(staffId, stageId, by);
      send(() => was ? api.remove('training_progress', { staff_id: staffId, stage_id: stageId }) : api.insert('training_progress', { staff_id: staffId, stage_id: stageId }));
    },
    setSales: (date, v) => { o.setSales(date, v); debounce('sales' + date, () => (v > 0 ? api.upsert('sales_daily', { date, amount: v }, 'date') : api.remove('sales_daily', { date })).then(soon)); },
    addIdea: (i) => { o.addIdea(i); send(() => api.insert('ideas', { kind: i.kind, title: i.title, body: i.body })); },
    likeIdea: (id, by) => { o.likeIdea(id, by); send(() => api.rpc('toggle_like', { idea: id })); },
    adoptIdea: (id) => {
      const idea = useStore.getState().ideas.find((x) => x.id === id); o.adoptIdea(id);
      send(async () => {
        await api.update('ideas', { adopted: true }, { id });
        if (idea?.kind === '메뉴' && !idea.adopted) await api.insert('recipes', { name: idea.title, category: '시험 메뉴', yield: '1인분', ingredients: [], steps: ['재료와 순서를 채워 주세요'], tip: `직원 아이디어에서 채택: ${idea.body}` });
      });
    },
    addRecipe: (r) => { o.addRecipe(r); send(() => api.insert('recipes', { name: r.name, category: r.category, yield: r.yield, ingredients: r.ingredients, steps: r.steps, tip: r.tip ?? null })); },
    setSettings: (p) => {
      o.setSettings(p); tick++;
      pendingSettings = { ...pendingSettings, ...api.settingsPatch(p) }; pendingLocal = { ...pendingLocal, ...p };
      debounce('settings', async () => {
        const patch = pendingSettings; pendingSettings = {};
        try { if (Object.keys(patch).length) await api.update('settings', patch, { id: 1 }); } finally { if (!later.has('settings')) pendingLocal = {}; tick++; }
        soon();
      });
    },
    setShiftTypes: (t) => { o.setShiftTypes(t); tick++; if (useStore.getState().setupDone) debounce('types', async () => { typesBusy++; try { await api.saveShiftTypes(t); } finally { typesBusy--; tick++; } soon(); }, 800); },
    finishSetup: (async () => {
      const st = useStore.getState();
      try {
        await api.rpc('finish_setup', {
          types: st.shiftTypes.map((t) => ({ name: t.name, start: t.start, end: t.end, brk: t.brk })),
          tpls: st.tpls.map((t) => ({ id: t.id, name: t.name, when: t.when, items: t.items.map((x) => ({ text: x.text, photo: x.photo })) })),
          guides: D.GUIDES.map((g) => ({ title: g.title, steps: g.steps })),
          stages: D.STAGES.map((g) => ({ group: g.group, name: g.name })),
        });
        o.finishSetup(); await reload();
      } catch (e) { toast(errText(e)); throw e; }
    }) as never,
    addFix: (f) => { o.addFix(f); send(() => api.insert('att_fix', { date: f.date, new_in: f.in != null ? hm(f.in) + ':00' : null, new_out: f.out != null ? hm(f.out) + ':00' : null, memo: f.memo })); },
    cancelFix: (id) => { o.cancelFix(id); send(() => api.remove('att_fix', { id })); },
    decideFix: (id, st) => { useStore.setState((x) => ({ fixes: x.fixes.map((y) => y.id === id ? { ...y, status: st } : y) })); send(() => api.rpc('decide_fix', { req: id, decision: st })); },
    publishWeek: ((monday: string) => saving(async () => {
      const n = Number(await api.rpc('publish_week', { monday }));
      const d = new Date(); useStore.setState((x) => ({ published: { ...x.published, [monday]: `${d.getMonth() + 1}.${d.getDate()} ${hm(d.getHours() * 60 + d.getMinutes())}` } }));
      return n;
    })) as never,
    resetDemo: () => {},
  });

  // 미리 보기 중에는 저장하는 동작을 모두 막는다 (읽음 표시는 조용히 건너뜀)
  // 화면이 곧바로 띄우는 "저장했어요" 안내보다 뒤에 보이도록 한 박자 늦게 알린다
  const later0 = () => setTimeout(() => toast(PREVIEW_MSG), 0);
  const st0 = useStore.getState() as unknown as Record<string, unknown>;
  const guard: Record<string, unknown> = {};
  for (const k of ['approve', 'reject', 'retire', 'updateStaff', 'editAtt', 'setShift', 'removeShift', 'addReq', 'decideReq', 'checkItem', 'setTpl', 'addNote', 'addNotice', 'toggleStage', 'setSales', 'addIdea', 'likeIdea', 'adoptIdea', 'addRecipe', 'setSettings', 'setShiftTypes', 'addFix', 'cancelFix', 'decideFix', 'publishWeek']) {
    const fn = st0[k] as (...a: unknown[]) => unknown;
    guard[k] = (...a: unknown[]) => { if (previewing()) { later0(); return undefined; } return fn(...a); };
  }
  for (const k of ['readNote', 'readNotice']) { const fn = st0[k] as (...a: unknown[]) => unknown; guard[k] = (...a: unknown[]) => (previewing() ? undefined : fn(...a)); }
  const cw = st0.copyWeek as (a: string, b: string) => number;
  guard.copyWeek = (a: string, b: string) => (previewing() ? (later0(), 0) : cw(a, b));
  useStore.setState(guard as never);

  supa.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') setTimeout(reload, 0); });
  // 다른 사람이 바꾼 것도 보이도록: 앱으로 돌아올 때와 1분마다 다시 읽는다
  // 화면을 옮길 때도 15초에 한 번은 새로 읽는다
  let last = 0; window.addEventListener('hashchange', () => { if (useLive.getState().me && Date.now() - last > 15_000) { last = Date.now(); soon(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') soon(); });
  setInterval(() => { if (document.visibilityState === 'visible' && useLive.getState().me) soon(); }, 60_000);
  void reload();
}
