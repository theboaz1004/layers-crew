import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, BellRing, ChevronRight, Loader2 } from 'lucide-react';
import { Page } from '../../components/Shell';
import { Avatar, Btn, Card, Chip, Title, Sheet, Field, inputCls, cx } from '../../components/ui';
import { useStore, useToast } from '../../store';
import { useNow } from '../../lib/useNow';
import { DOW, hm, dur, today, mdDow, nowMin, toMin, addDays, now, ymd, LIVE } from '../../lib/time';
import { punchLive, useLive, setPreview } from '../../live';
import { useNavigate } from 'react-router-dom';
import { errText } from '../../lib/supa';
import { locate, locLabel } from '../../lib/geo';
import { shiftLabel } from '../../lib/derive';
import { PushCard } from '../../components/PushCard';

export default function StaffHome() {
  const t = useNow();
  const s = useStore();
  const show = useToast((x) => x.show);
  const preview = useLive((x) => x.preview); const nav = useNavigate();
  const me = s.staff.find((x) => x.id === s.who.staffId)!;
  const d = today(), m = nowMin();
  const sh = s.shifts.find((x) => x.staffId === me.id && x.date === d);
  const att = s.att.find((x) => x.staffId === me.id && x.date === d);
  const [busy, setBusy] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false); const [note, setNote] = useState('');
  const punch = async (kind: 'in' | 'out') => {
    if (preview) { show(`미리 보기라 ${kind === 'in' ? '출근' : '퇴근'}이 기록되지 않아요`); return; }
    setBusy(true);
    if (LIVE) {
      try { const loc = await punchLive(kind); show(`${kind === 'in' ? '출근' : '퇴근'}했어요 · ${locLabel(loc)}`); }
      catch (e) { show(errText(e)); } finally { setBusy(false); }
      return;
    }
    const loc = s.settings.locCheck ? await locate(s.settings, s.settings.radius, s.settings.demoLoc) : { kind: 'unknown' as const };
    s.punch(me.id, kind, loc); setBusy(false);
    show(`${kind === 'in' ? '출근' : '퇴근'}했어요 · ${locLabel(loc)}`);
  };
  const late = sh && !att?.in && m >= sh.start + s.settings.remindIn[0];
  const unread = s.notices.filter((n) => n.important && !n.readBy.includes(me.id));
  const notes = s.notes.filter((n) => !n.readBy.includes(me.id)).slice(0, 3);
  const tpl = sh ? (sh.start <= 9 * 60 ? s.tpls.find((x) => x.id === 'open') : sh.end >= 20 * 60 ? s.tpls.find((x) => x.id === 'close') : undefined) : undefined;
  const run = tpl ? s.runs[`${d}|${tpl.id}`] ?? {} : {};
  const crew = s.shifts.filter((x) => x.date === d && x.staffId !== me.id).sort((a, b) => a.start - b.start);
  const next = s.shifts.filter((x) => x.staffId === me.id && x.date > d).sort((a, b) => a.date.localeCompare(b.date))[0];
  const workedMin = att?.in ? (att.out ? att.out.t : m) - att.in.t : 0;

  return (
    <Page title={`${me.name.length === 3 ? me.name.slice(1) : me.name}님, 안녕하세요`} sub={`${t.getMonth() + 1}월 ${t.getDate()}일 ${DOW[t.getDay()]}요일`} right={<Link to="/s/me" aria-label="내 정보"><Avatar name={me.name} color={me.color} size={38} /></Link>}>
      {preview && <button onClick={() => { setPreview(false); nav('/', { replace: true }); }} className="mb-4 flex w-full items-center justify-between rounded-2xl bg-warn-soft px-4 py-3 text-left text-[13.5px] font-semibold text-warn">관리자 미리 보기 중 · 눌러도 저장되지 않아요<span className="underline">돌아가기</span></button>}
      {LIVE && !preview && <PushCard who="staff" />}
      {late && (
        <div className="mb-3 flex items-center gap-3 rounded-3xl bg-bad-soft px-5 py-4 text-bad">
          <BellRing size={20} className="shrink-0" />
          <div className="text-[14px] font-semibold">출근을 아직 안 눌렀어요 · {hm(sh!.start)} 근무</div>
        </div>
      )}
      {/* 출퇴근 */}
      <div className="rounded-[32px] bg-surface p-6">
        <div className="flex items-center justify-between text-[14px] text-sub">
          <span>{sh ? `오늘 ${shiftLabel(sh)} · ${sh.position}` : '오늘은 근무표에 없는 날이에요'}</span>
          {att?.in && !att.out && <Chip tone="good">근무 중</Chip>}
        </div>
        <div className="num mt-3 text-[54px] font-bold leading-none tracking-[-0.04em]">{hm(t.getHours() * 60 + t.getMinutes())}</div>
        {att?.in && (
          <div className="mt-4 space-y-1.5 text-[14px]">
            <div className="flex items-center gap-2"><span className="w-10 text-sub">출근</span><b className="num">{hm(att.in.t)}</b><Chip tone={att.in.loc.kind === 'store' ? 'good' : att.in.loc.kind === 'outside' ? 'warn' : 'muted'}>{locLabel(att.in.loc)}</Chip></div>
            {att.out && <div className="flex items-center gap-2"><span className="w-10 text-sub">퇴근</span><b className="num">{hm(att.out.t)}</b><Chip tone={att.out.loc.kind === 'store' ? 'good' : att.out.loc.kind === 'outside' ? 'warn' : 'muted'}>{locLabel(att.out.loc)}</Chip></div>}
            <div className="flex items-center gap-2"><span className="w-10 text-sub">{att.out ? '근무' : '지금'}</span><b>{dur(Math.max(0, workedMin))}</b></div>
          </div>
        )}
        <div className="mt-6">
          {!att?.in && <Btn kind="primary" size="lg" className="h-16 rounded-3xl text-[18px]" onClick={() => punch('in')} disabled={busy}>{busy ? <><Loader2 size={20} className="animate-spin" />위치 확인 중</> : '출근하기'}</Btn>}
          {att?.in && !att.out && <Btn kind="line" size="lg" className="h-16 rounded-3xl border-2 border-ink text-[18px]" onClick={() => punch('out')} disabled={busy}>{busy ? <><Loader2 size={20} className="animate-spin" />위치 확인 중</> : '퇴근하기'}</Btn>}
          {att?.out && <div className="rounded-2xl bg-bg py-4 text-center text-[15px] font-semibold text-sub">오늘 근무가 끝났어요. 수고했어요</div>}
          {!att?.out && s.settings.locCheck && <p className="mt-3 flex items-center justify-center gap-1 text-[12.5px] text-faint"><MapPin size={13} />누르는 순간 매장에서 눌렀는지 함께 기록해요</p>}
        </div>
      </div>

      <FixCard />

      {unread.map((n) => (
        <Card key={n.id} className="mt-3">
          <div className="flex items-center gap-2"><Chip tone="brand">중요 공지</Chip><span className="text-[12px] text-faint">{n.date.slice(5).replace('-', '.')}</span></div>
          <b className="mt-2 block text-[16px]">{n.title}</b>
          <p className="mt-1 text-[14px] leading-relaxed text-sub">{n.body}</p>
          <Btn kind="primary" size="sm" className="mt-3" onClick={() => { s.readNotice(n.id, me.id); show('확인했어요'); }}>확인했어요</Btn>
        </Card>
      ))}

      {tpl && (
        <Link to={`/s/check/${tpl.id}`} className="mt-3 flex items-center gap-4 rounded-3xl bg-surface p-5">
          <div className="relative h-12 w-12 shrink-0">
            <svg viewBox="0 0 36 36" className="h-12 w-12 -rotate-90"><circle cx="18" cy="18" r="15" fill="none" stroke="var(--surface2)" strokeWidth="4" /><circle cx="18" cy="18" r="15" fill="none" stroke="var(--brand)" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(Object.keys(run).length / tpl.items.length) * 94.2} 94.2`} /></svg>
            <span className="num absolute inset-0 flex items-center justify-center text-[12px] font-bold">{Object.keys(run).length}/{tpl.items.length}</span>
          </div>
          <div className="flex-1"><b className="block text-[16px]">{tpl.name} 체크리스트</b><span className="text-[13px] text-sub">{tpl.when} · 사진이 필요한 항목 {tpl.items.filter((i) => i.photo).length}개</span></div>
          <ChevronRight size={20} className="text-faint" />
        </Link>
      )}

      <Title action={<button onClick={() => setNoteOpen(true)}>메모 남기기</button>}>인수인계</Title>
      {notes.length === 0 ? <Card className="text-[14px] text-sub">새로 읽을 메모가 없어요</Card> : notes.map((n) => {
        const by = s.staff.find((x) => x.id === n.by)!;
        return (
          <Card key={n.id} className="mb-2">
            <div className="flex items-center gap-2 text-[13px] text-sub"><Avatar name={by.name} color={by.color} size={22} /><b className="text-ink">{by.name}</b><span>{n.at.slice(5).replace('-', '.')}</span></div>
            <p className="mt-2 text-[15px] leading-relaxed">{n.text}</p>
            <Btn kind="soft" size="sm" className="mt-3" onClick={() => s.readNote(n.id, me.id)}>읽었어요</Btn>
          </Card>
        );
      })}

      <Title>오늘 함께 일해요</Title>
      <div className="scroll-x -mx-5 flex gap-2 px-5">
        {crew.map((c) => { const p = s.staff.find((x) => x.id === c.staffId)!; return (
          <div key={c.id} className="w-[104px] shrink-0 rounded-3xl bg-surface p-4">
            <Avatar name={p.name} color={p.color} size={34} />
            <b className="mt-2 block text-[14px]">{p.name}</b>
            <span className="num block text-[12px] text-sub">{hm(c.start)}–{hm(c.end)}</span>
            <span className="block text-[12px] text-faint">{c.position}</span>
          </div>); })}
      </div>
      {next && <p className="mt-5 px-1 text-[13px] text-sub">다음 근무 · {mdDow(next.date)} {shiftLabel(next)}</p>}

      <Sheet open={noteOpen} onClose={() => setNoteOpen(false)} title="인수인계 메모">
        <textarea className={cx(inputCls, 'h-32 py-3')} value={note} onChange={(e) => setNote(e.target.value)} placeholder="다음 근무자가 알아야 할 것 (재료 부족, 예약, 고장 등)" />
        <Btn kind="primary" size="lg" className="mt-3" disabled={!note.trim()} onClick={() => { s.addNote(me.id, note.trim()); setNote(''); setNoteOpen(false); show('메모를 남겼어요'); }}>남기기</Btn>
      </Sheet>
    </Page>
  );
}

const FIX_REASONS = ['퇴근 버튼을 깜빡함', '출근 버튼을 깜빡함', '휴대폰 문제', '기타'];
/** 출퇴근 기록이 빠진 날 → 직원이 시간을 적어 점장님께 요청 */
function FixCard() {
  const s = useStore(); const show = useToast((x) => x.show);
  const me = s.staff.find((x) => x.id === s.who.staffId);
  const [open, setOpen] = useState<{ date: string; hasIn?: number } | null>(null);
  const [f, setF] = useState({ in: '', out: '', memo: '' });
  if (!me) return null;
  const d0 = today(), since = ymd(addDays(now(), -14));
  const mine = s.fixes.filter((x) => x.staffId === me.id);
  const asked = new Set(mine.filter((x) => x.status !== '승인').map((x) => x.date));
  const days = new Map<string, { date: string; hasIn?: number }>();
  for (const a of s.att) if (a.staffId === me.id && a.date >= since && a.date < d0 && a.in && !a.out && !asked.has(a.date)) days.set(a.date, { date: a.date, hasIn: a.in.t });
  for (const x of s.shifts) if (x.staffId === me.id && x.date >= since && x.date < d0 && !asked.has(x.date) && !s.att.some((a) => a.staffId === me.id && a.date === x.date && a.in)
    && !s.reqs.some((r) => r.staffId === me.id && r.date === x.date && r.type === '휴무' && r.status === '승인')) days.set(x.date, { date: x.date });
  const list = [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
  const pend = mine.filter((x) => x.status === '대기');
  if (!list.length && !pend.length) return null;
  const openFor = (m: { date: string; hasIn?: number }) => { const sh = s.shifts.find((x) => x.staffId === me.id && x.date === m.date); setF({ in: m.hasIn != null ? '' : sh ? hm(sh.start) : '', out: sh ? hm(sh.end) : '', memo: m.hasIn != null ? FIX_REASONS[0] : '' }); setOpen(m); };
  const send = () => {
    if (!open) return;
    s.addFix({ staffId: me.id, date: open.date, in: open.hasIn == null && f.in ? toMin(f.in) : undefined, out: f.out ? toMin(f.out) : undefined, memo: f.memo });
    setOpen(null); show('점장님께 보냈어요 · 승인되면 알려 드려요');
  };
  const bad = !open ? true : !f.memo || !f.out || (open.hasIn == null && !f.in) || toMin(f.out) <= (open.hasIn ?? (f.in ? toMin(f.in) : 0));
  return (
    <Card className="mt-3">
      <b className="block text-[16px]">출퇴근 기록이 빠진 날</b>
      <span className="text-[13px] text-sub">시간을 알려 주면 점장님이 확인하고 고쳐요</span>
      <div className="mt-2">
        {list.map((m) => (
          <div key={m.date} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
            <span className="flex-1 text-[15px]">{mdDow(m.date)} <span className="text-[13px] text-sub">{m.hasIn != null ? `출근 ${hm(m.hasIn)} · 퇴근 기록 없음` : '출퇴근 기록 없음'}</span></span>
            <Btn kind="soft" size="sm" onClick={() => openFor(m)}>시간 알려 주기</Btn>
          </div>))}
        {pend.map((x) => (
          <div key={x.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
            <span className="flex-1 text-[15px]">{mdDow(x.date)} <span className="num text-[13px] text-sub">{x.in != null ? `출근 ${hm(x.in)} · ` : ''}{x.out != null ? `퇴근 ${hm(x.out)}` : ''}</span></span>
            <Chip tone="warn">확인 중</Chip>
          </div>))}
      </div>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? `${mdDow(open.date)} 기록 알려 주기` : ''}>
        {open?.hasIn != null && <p className="mb-3 text-[14px] text-sub">출근 {hm(open.hasIn)}은 기록돼 있어요. 퇴근한 시간만 알려 주세요.</p>}
        <div className="grid grid-cols-2 gap-2">
          {open?.hasIn == null && <Field label="출근한 시간"><input type="time" className={inputCls} value={f.in} onChange={(e) => setF({ ...f, in: e.target.value })} /></Field>}
          <Field label="퇴근한 시간"><input type="time" className={inputCls} value={f.out} onChange={(e) => setF({ ...f, out: e.target.value })} /></Field>
        </div>
        <Field label="사유"><div className="flex flex-wrap gap-1.5">{FIX_REASONS.map((r) => <button key={r} onClick={() => setF({ ...f, memo: r })} className={cx('h-9 rounded-full px-3.5 text-[13px] font-semibold', f.memo === r ? 'bg-ink text-bg' : 'bg-surface')}>{r}</button>)}</div></Field>
        <Btn kind="primary" size="lg" disabled={bad} onClick={send}>점장님께 보내기</Btn>
        <p className="mt-3 text-center text-[12.5px] text-faint">실제로 일한 시간을 적어 주세요. 고친 기록은 원래 기록과 함께 남아요.</p>
      </Sheet>
    </Card>
  );
}
