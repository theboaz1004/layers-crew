import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Send } from 'lucide-react';
import { Page } from '../../components/Shell';
import { Avatar, Btn, Card, Chip, Field, Seg, Sheet, inputCls, cx, Empty } from '../../components/ui';
import { useStore, useToast } from '../../store';
import { addDays, DOW, parse, startOfWeek, today, ymd, md, hm, toMin, now, dur } from '../../lib/time';
import { errText } from '../../lib/supa';
import { locLabel } from '../../lib/geo';
import { flagOf, flagTone, lateMin, weekPlanned, isClosed } from '../../lib/derive';
import type { Shift } from '../../data/seed';

/** 칸 안에 짧게: 10:30 → 10:30, 19:00 → 19 */
const short = (m: number) => (m % 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : `${Math.floor(m / 60)}`);

type Tab = 'roster' | 'req' | 'att';
export default function ManagerSchedule() {
  const [q, setQ] = useSearchParams();
  const tab = (q.get('tab') as Tab) || 'roster';
  const s = useStore();
  const pend = s.reqs.filter((r) => r.status === '대기').length + s.fixes.filter((f) => f.status === '대기').length;
  return (
    <Page title="일정" wide>
      <div className="max-w-[480px]"><Seg items={[{ v: 'roster', l: '근무표' }, { v: 'req', l: `요청${pend ? ` ${pend}` : ''}` }, { v: 'att', l: '출퇴근 기록' }]} value={tab} onChange={(v) => setQ({ tab: v }, { replace: true })} /></div>
      <div className="mt-4">{tab === 'roster' ? <Roster /> : tab === 'req' ? <Requests /> : <AttLog />}</div>
    </Page>
  );
}

function Roster() {
  const s = useStore(); const show = useToast((x) => x.show);
  const [mon, setMon] = useState(ymd(startOfWeek(now())));
  const [edit, setEdit] = useState<{ staffId: string; date: string } | null>(null);
  const [f, setF] = useState({ start: '10:00', end: '16:00', brk: 30, position: '홀' });
  const days = Array.from({ length: 7 }, (_, i) => ymd(addDays(parse(mon), i)));
  const people = s.staff.filter((x) => x.status === 'active');
  const find = (sid: string, d: string) => s.shifts.find((x) => x.staffId === sid && x.date === d);
  const off = (sid: string, d: string) => s.reqs.find((r) => r.staffId === sid && r.date === d && r.status === '승인' && r.type === '휴무');
  const count = (d: string) => s.shifts.filter((x) => x.date === d && people.some((p) => p.id === x.staffId)).length;
  const shut = (d: string) => isClosed(s.settings, d);
  const need = (d: string) => (shut(d) ? 0 : s.settings.minStaff[(parse(d).getDay() + 6) % 7]);
  const openEdit = (sid: string, d: string) => { const x = find(sid, d); setF(x ? { start: hm(x.start), end: hm(x.end), brk: x.brk, position: x.position } : { start: '10:00', end: '16:00', brk: 30, position: '홀' }); setEdit({ staffId: sid, date: d }); };
  const save = () => { if (!edit) return; s.setShift({ id: `${edit.staffId}-${edit.date}`, staffId: edit.staffId, date: edit.date, start: toMin(f.start), end: toMin(f.end), brk: f.brk, position: f.position } as Shift); setEdit(null); show('저장했어요'); };
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button className="flex h-10 w-10 items-center justify-center rounded-full bg-surface" onClick={() => setMon(ymd(addDays(parse(mon), -7)))} aria-label="이전 주"><ChevronLeft size={18} /></button>
          <b className="num px-2 text-[16px]">{md(days[0])} – {md(days[6])}</b>
          <button className="flex h-10 w-10 items-center justify-center rounded-full bg-surface" onClick={() => setMon(ymd(addDays(parse(mon), 7)))} aria-label="다음 주"><ChevronRight size={18} /></button>
        </div>
        <Btn kind="soft" size="sm" onClick={() => { const n = s.copyWeek(ymd(addDays(parse(mon), -7)), mon); show(n ? `지난주에서 ${n}칸을 가져왔어요` : '가져올 근무가 없어요'); }}>지난주 복사</Btn>
      </div>
      <PublishBar mon={mon} />
      <div className="-mx-3 mt-3 sm:mx-0">
        <table className="w-full table-fixed border-separate border-spacing-[3px] sm:border-spacing-1">
          <colgroup><col className="w-[50px] sm:w-[110px]" />{days.map((d) => <col key={d} />)}</colgroup>
          <thead><tr>
            <th />
            {days.map((d) => { const c = count(d), n = need(d); return (
              <th key={d} className={cx('pb-1 text-center text-[12px] font-semibold sm:text-[13px]', d === today() ? 'text-brand-text' : 'text-sub')}>
                <div>{DOW[parse(d).getDay()]}</div>
                <div className={cx('num text-[13px] sm:text-[14px]', d === today() ? 'text-brand-text' : 'text-ink')}>{parse(d).getDate()}</div>
                <div className={cx('num mt-0.5 text-[10.5px] font-semibold', shut(d) && !c ? 'text-faint' : c < n ? 'rounded-full bg-bad-soft text-bad' : 'text-faint')}>{shut(d) && !c ? '휴무' : c < n ? `${c}/${n}` : `${c}명`}</div>
              </th>); })}
          </tr></thead>
          <tbody>{people.map((p) => { const wk = weekPlanned(p.id, s.shifts, mon); return (
            <tr key={p.id}>
              <td className="pr-0.5">
                <div className="flex items-center gap-2"><span className="hidden sm:inline-flex"><Avatar name={p.name} color={p.color} size={26} /></span>
                  <div className="min-w-0"><b className="block truncate text-[12.5px] sm:text-[13px]">{p.name}</b><span className={cx('num block text-[10.5px]', p.role === 'part' && wk >= 900 ? 'font-semibold text-warn' : 'text-faint')}>{Math.round(wk / 60)}시간</span></div>
                </div>
              </td>
              {days.map((d) => { const x = find(p.id, d), o = off(p.id, d); return (
                <td key={d} className="p-0">
                  <button onClick={() => openEdit(p.id, d)} aria-label={`${p.name} ${md(d)}`} className={cx('num flex h-[46px] w-full flex-col items-center justify-center rounded-xl text-[11px] leading-[1.25] sm:h-[52px] sm:rounded-2xl sm:text-[12px]', x ? 'font-semibold text-white' : o ? 'bg-surface2 text-sub' : shut(d) ? 'bg-surface2/60 text-faint' : 'bg-surface text-faint')} style={x ? { background: p.color } : undefined}>
                    {x ? <><span>{short(x.start)}</span><span className="opacity-80">{short(x.end)}</span></> : o ? '휴무' : shut(d) ? '·' : '+'}
                  </button>
                </td>); })}
            </tr>); })}</tbody>
        </table>
      </div>
      <p className="mt-3 text-[12.5px] text-sub">칸을 누르면 근무를 넣거나 고쳐요. 빨간 숫자는 최소 인원보다 모자란 날이에요. 이름 아래 숫자는 그 주 근무시간이고, 주황색은 주 15시간 이상이에요.</p>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit ? `${s.staff.find((x) => x.id === edit.staffId)?.name} · ${md(edit.date)} ${DOW[parse(edit.date).getDay()]}` : ''}>
        {edit && shut(edit.date) && <p className="mb-3 rounded-2xl bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">매장 쉬는 날이에요. 특별히 문을 여는 날이면 그대로 넣어도 돼요.</p>}
        <div className="mb-4 flex flex-wrap gap-1.5">{s.shiftTypes.map((ty) => <button key={ty.id} onClick={() => setF({ ...f, start: ty.start, end: ty.end, brk: ty.brk })} className={cx('h-10 rounded-full px-4 text-[13px] font-semibold', f.start === ty.start && f.end === ty.end ? 'bg-ink text-bg' : 'bg-surface')}>{ty.name} {ty.start}–{ty.end}</button>)}</div>
        <div className="grid grid-cols-2 gap-2"><Field label="시작"><input type="time" className={inputCls} value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field><Field label="끝"><input type="time" className={inputCls} value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field></div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="휴게"><select className={inputCls} value={f.brk} onChange={(e) => setF({ ...f, brk: +e.target.value })}>{[0, 30, 60, 90].map((b) => <option key={b} value={b}>{b}분</option>)}</select></Field>
          <Field label="맡은 자리"><select className={inputCls} value={f.position} onChange={(e) => setF({ ...f, position: e.target.value })}>{['바리스타', '주방', '홀'].map((p) => <option key={p}>{p}</option>)}</select></Field>
        </div>
        <div className="mt-2 flex gap-2">
          {edit && find(edit.staffId, edit.date) && <Btn kind="danger" size="lg" className="!w-auto flex-1" onClick={() => { s.removeShift(`${edit.staffId}-${edit.date}`); setEdit(null); show('근무를 지웠어요'); }}>지우기</Btn>}
          <Btn kind="primary" size="lg" className="!w-auto flex-[2]" onClick={save}>저장</Btn>
        </div>
      </Sheet>
    </>
  );
}

/** 이 주 근무표를 직원에게 알리기 (확정). 확정 뒤 바뀐 근무는 서버가 그 직원에게 바로 알린다 */
function PublishBar({ mon }: { mon: string }) {
  const s = useStore(); const show = useToast((x) => x.show); const [busy, setBusy] = useState(false);
  const sun = ymd(addDays(parse(mon), 6));
  if (sun < today()) return null;
  const has = s.shifts.some((x) => x.date >= mon && x.date <= sun);
  const at = s.published[mon];
  const go = async () => {
    setBusy(true);
    try { const n = await s.publishWeek(mon); if (n != null) show(n ? `${n}명에게 근무표를 알렸어요` : '이 주에 근무가 있는 직원이 없어요'); }
    catch (e) { show(errText(e)); } finally { setBusy(false); }
  };
  return (
    <div className={cx('mt-3 flex items-center gap-3 rounded-2xl px-4 py-3', at ? 'bg-surface' : 'bg-brand-soft')}>
      <span className="flex-1 text-[13px] leading-snug">{at ? <><b className="text-[14px]">직원에게 알렸어요</b> <span className="text-sub">· {at}</span><br /><span className="text-sub">이제 근무를 바꾸면 그 직원에게 바로 알림이 가요</span></>
        : <><b className="text-[14px]">아직 직원에게 알리지 않았어요</b><br /><span className="text-sub">다 짰으면 알려 주세요. 근무가 있는 직원에게 알림이 가요</span></>}</span>
      <Btn kind={at ? 'soft' : 'primary'} size="sm" disabled={busy || !has} onClick={go}><Send size={14} />{at ? '다시 알리기' : '알리기'}</Btn>
    </div>
  );
}

/** 다음 달 휴무 요청을 마감일 뒤에 보냈는지 */
const lateReq = (r: { date: string; createdAt: string }, deadline: number) => {
  if (!deadline) return false;
  const c = parse(r.createdAt); const nm = new Date(c.getFullYear(), c.getMonth() + 1, 1);
  return r.date.slice(0, 7) === `${nm.getFullYear()}-${String(nm.getMonth() + 1).padStart(2, '0')}` && c.getDate() > deadline;
};

function Requests() {
  const s = useStore(); const show = useToast((x) => x.show);
  const pend = s.reqs.filter((r) => r.status === '대기'), done = s.reqs.filter((r) => r.status !== '대기');
  const fixes = s.fixes.filter((f) => f.status === '대기');
  const R = ({ r }: { r: typeof s.reqs[number] }) => { const p = s.staff.find((x) => x.id === r.staffId)!; return (
    <div className="flex items-center gap-3 border-b border-line py-3.5 last:border-0">
      <Avatar name={p.name} color={p.color} size={34} />
      <div className="min-w-0 flex-1"><b className="text-[15px]">{p.name} · {r.type}</b>{r.status === '대기' && r.type === '휴무' && lateReq(r, s.settings.reqDeadline) && <Chip tone="warn">마감 뒤</Chip>}<div className="num text-[13px] text-sub">{md(r.date)} ({DOW[parse(r.date).getDay()]}){r.memo ? ` · ${r.memo}` : ''}</div></div>
      {r.status === '대기' ? <div className="flex gap-1.5"><Btn kind="soft" size="sm" onClick={() => { s.decideReq(r.id, '반려'); show('반려했어요 · 직원에게 알렸어요'); }}>반려</Btn><Btn kind="primary" size="sm" onClick={() => { s.decideReq(r.id, '승인'); show(r.type === '휴무' ? '승인했어요 · 그날 근무를 비웠어요' : '승인했어요'); }}>승인</Btn></div>
        : <Chip tone={r.status === '승인' ? 'good' : 'bad'}>{r.status}</Chip>}
    </div>); };
  return (
    <div className="max-w-[640px]">
      {fixes.length > 0 && <>
        <h3 className="mb-2 px-1 text-[14px] font-semibold text-sub">출퇴근 기록 수정 요청</h3>
        <Card className="mb-6 py-1">{fixes.map((f) => { const p = s.staff.find((x) => x.id === f.staffId); const a = s.att.find((x) => x.staffId === f.staffId && x.date === f.date); if (!p) return null; return (
          <div key={f.id} className="border-b border-line py-3.5 last:border-0">
            <div className="flex items-center gap-3"><Avatar name={p.name} color={p.color} size={34} />
              <div className="min-w-0 flex-1"><b className="text-[15px]">{p.name} · {md(f.date)} ({DOW[parse(f.date).getDay()]})</b>
                <div className="num text-[13px] text-sub">요청 {f.in != null ? `출근 ${hm(f.in)} · ` : ''}{f.out != null ? `퇴근 ${hm(f.out)}` : ''}{f.memo ? ` · ${f.memo}` : ''}</div>
                <div className="num text-[12.5px] text-faint">지금 기록 출근 {a?.in ? hm(a.in.t) : '—'} · 퇴근 {a?.out ? hm(a.out.t) : '—'}</div></div></div>
            <div className="mt-2.5 flex justify-end gap-1.5"><Btn kind="soft" size="sm" onClick={() => { s.decideFix(f.id, '반려'); show('반려했어요 · 직원에게 알렸어요'); }}>반려</Btn><Btn kind="primary" size="sm" onClick={() => { s.decideFix(f.id, '승인'); show('기록을 고쳤어요 · 원래 기록도 남아요'); }}>승인하고 고치기</Btn></div>
          </div>); })}</Card>
      </>}
      {pend.length === 0 ? <Empty>{fixes.length ? '기다리는 휴무·일정 요청이 없어요' : '기다리는 요청이 없어요'}</Empty> : <Card className="py-1">{pend.map((r) => <R key={r.id} r={r} />)}</Card>}
      {done.length > 0 && <><h3 className="mb-2 mt-6 px-1 text-[14px] font-semibold text-sub">처리한 요청</h3><Card className="py-1">{done.map((r) => <R key={r.id} r={r} />)}</Card></>}
    </div>
  );
}

const REASONS = ['출근 버튼을 깜빡함', '퇴근 버튼을 깜빡함', '휴대폰 문제', '외부 업무 (납품·심부름)', '근무표 변경 반영', '기타'];
function AttLog() {
  const s = useStore(); const show = useToast((x) => x.show);
  const [d, setD] = useState(today());
  const [only, setOnly] = useState(false);
  const [edit, setEdit] = useState<{ sid: string } | null>(null);
  const [f, setF] = useState({ in: '', out: '', reason: '' });
  const rows = s.shifts.filter((x) => x.date === d).sort((a, b) => a.start - b.start).map((sh) => { const a = s.att.find((x) => x.staffId === sh.staffId && x.date === d); return { sh, a, f: flagOf(sh, a), p: s.staff.find((x) => x.id === sh.staffId)! }; })
    .filter((r) => !only || !['퇴근', '근무 중', '출근 전', '예정'].includes(r.f) || (r.a?.in && r.a.in.loc.kind !== 'store') || (r.a?.out && r.a.out.loc.kind !== 'store'));
  const cur = edit ? s.att.find((x) => x.staffId === edit.sid && x.date === d) : undefined;
  const P = ({ label, p }: { label: string; p?: { t: number; loc: { kind: string; dist?: number } } }) => (
    <span className="flex items-center gap-1.5"><span className="text-faint">{label}</span>{p ? <><b className="num">{hm(p.t)}</b><Chip tone={p.loc.kind === 'store' ? 'good' : p.loc.kind === 'outside' ? 'warn' : 'muted'}>{locLabel(p.loc as never)}</Chip></> : <span className="text-faint">—</span>}</span>
  );
  return (
    <div className="max-w-[640px]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button className="flex h-10 w-10 items-center justify-center rounded-full bg-surface" onClick={() => setD(ymd(addDays(parse(d), -1)))} aria-label="전날"><ChevronLeft size={18} /></button>
          <b className="num px-2 text-[16px]">{md(d)} {DOW[parse(d).getDay()]}</b>
          <button className="flex h-10 w-10 items-center justify-center rounded-full bg-surface disabled:opacity-30" disabled={d >= today()} onClick={() => setD(ymd(addDays(parse(d), 1)))} aria-label="다음날"><ChevronRight size={18} /></button>
        </div>
        <button onClick={() => setOnly(!only)} className={cx('h-9 rounded-full px-3.5 text-[13px] font-semibold', only ? 'bg-ink text-bg' : 'bg-surface text-sub')}>확인 필요만</button>
      </div>
      <div className="mt-4 space-y-2">
        {rows.length === 0 && <Empty>확인할 기록이 없어요</Empty>}
        {rows.map(({ sh, a, f: fl, p }) => (
          <Card key={sh.id} className="p-4">
            <div className="flex items-center gap-2.5"><Avatar name={p.name} color={p.color} size={30} /><b className="flex-1 text-[15px]">{p.name} <span className="num text-[13px] font-normal text-sub">{hm(sh.start)}–{hm(sh.end)}</span></b><Chip tone={flagTone(fl)}>{fl === '지각' ? `지각 ${lateMin(sh, a)}분` : fl}</Chip></div>
            <div className="mt-3 flex items-end gap-2"><div className="flex flex-1 flex-wrap gap-x-4 gap-y-1.5 text-[13.5px]"><P label="출근" p={a?.in} /><P label="퇴근" p={a?.out} /></div>
              {d <= today() && <button className="-mb-1 -mr-1 shrink-0 rounded-full px-2.5 py-1.5 text-[13px] font-semibold text-brand-text" onClick={() => { setF({ in: a?.in ? hm(a.in.t) : hm(sh.start), out: a?.out ? hm(a.out.t) : hm(sh.end), reason: '' }); setEdit({ sid: p.id }); }}>고치기</button>}</div>
            {a?.reminded && a.reminded.length > 0 && <div className="mt-2 text-[12.5px] text-sub">알림: {a.reminded.join(' → ')}</div>}
            {a?.edits.map((e, i) => <div key={i} className="mt-2 rounded-xl bg-bg px-3 py-2 text-[12.5px] text-sub">수정 · {e.at.slice(5)} · {e.reason} (원래 {e.before.in != null ? hm(e.before.in) : '—'}–{e.before.out != null ? hm(e.before.out) : '—'})</div>)}
          </Card>))}
      </div>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title="출퇴근 기록 고치기">
        {cur?.in && <p className="mb-3 text-[13px] text-sub">원래 기록 출근 {hm(cur.in.t)}{cur.out ? ` · 퇴근 ${hm(cur.out.t)}` : ''}. 고친 내용은 원래 값과 함께 남아요.</p>}
        <div className="grid grid-cols-2 gap-2"><Field label="출근"><input type="time" className={inputCls} value={f.in} onChange={(e) => setF({ ...f, in: e.target.value })} /></Field><Field label="퇴근"><input type="time" className={inputCls} value={f.out} onChange={(e) => setF({ ...f, out: e.target.value })} /></Field></div>
        <Field label="사유 (필수)"><div className="flex flex-wrap gap-1.5">{REASONS.map((r) => <button key={r} onClick={() => setF({ ...f, reason: r })} className={cx('h-9 rounded-full px-3.5 text-[13px] font-semibold', f.reason === r ? 'bg-ink text-bg' : 'bg-surface')}>{r}</button>)}</div></Field>
        <Btn kind="primary" size="lg" disabled={!f.reason} onClick={() => { if (!edit) return; s.editAtt(edit.sid, d, { in: f.in ? toMin(f.in) : undefined, out: f.out ? toMin(f.out) : undefined }, f.reason); setEdit(null); show('고쳤어요 · 기록이 남아요'); }}>저장</Btn>
        {cur && cur.in && cur.out && <p className="mt-3 text-center text-[12.5px] text-faint">현재 근무 {dur(Math.max(0, cur.out.t - cur.in.t))}</p>}
      </Sheet>
    </div>
  );
}
