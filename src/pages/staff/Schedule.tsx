import { useState } from 'react';
import { Page } from '../../components/Shell';
import { Avatar, Btn, Card, Chip, Field, Seg, Sheet, Title, inputCls, cx } from '../../components/ui';
import { useStore, useToast } from '../../store';
import { addDays, DOW, parse, startOfWeek, today, ymd, md, mdDow, dur, now } from '../../lib/time';
import { shiftLabel, monthHours, isClosed } from '../../lib/derive';

export default function StaffSchedule() {
  const s = useStore(); const show = useToast((x) => x.show);
  const me = s.staff.find((x) => x.id === s.who.staffId)!;
  const [mon, setMon] = useState(ymd(startOfWeek(now())));
  const [sel, setSel] = useState(today());
  const [view, setView] = useState<'me' | 'all'>('me');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<{ type: '휴무' | '개인일정'; date: string; memo: string }>({ type: '휴무', date: ymd(addDays(now(), 7)), memo: '' });
  const days = Array.from({ length: 7 }, (_, i) => ymd(addDays(parse(mon), i)));
  const mine = (d: string) => s.shifts.find((x) => x.staffId === me.id && x.date === d);
  const dayShifts = s.shifts.filter((x) => x.date === sel).sort((a, b) => a.start - b.start);
  const month = today().slice(0, 7);
  const mh = monthHours(me.id, s.shifts, s.att, month);
  const reqs = s.reqs.filter((r) => r.staffId === me.id);
  return (
    <Page title="일정" right={<Btn kind="soft" size="sm" onClick={() => setOpen(true)}>휴무·일정 요청</Btn>}>
      <div className="flex items-center justify-between px-1 text-[14px] font-semibold">
        <button className="px-2 py-1 text-sub" onClick={() => setMon(ymd(addDays(parse(mon), -7)))}>이전 주</button>
        <span>{md(days[0])} – {md(days[6])}</span>
        <button className="px-2 py-1 text-sub" onClick={() => setMon(ymd(addDays(parse(mon), 7)))}>다음 주</button>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1">
        {days.map((d) => { const w = mine(d); const isT = d === today(); return (
          <button key={d} onClick={() => setSel(d)} className={cx('flex flex-col items-center rounded-2xl py-2.5', sel === d ? 'bg-ink text-bg' : 'bg-surface')}>
            <span className={cx('text-[11px]', sel === d ? 'opacity-70' : 'text-sub')}>{DOW[parse(d).getDay()]}</span>
            <b className={cx('num text-[16px]', isT && sel !== d && 'text-brand-text')}>{parse(d).getDate()}</b>
            <i className={cx('mt-1 h-1.5 w-1.5 rounded-full', w ? (sel === d ? 'bg-bg' : 'bg-brand') : 'bg-transparent')} />
          </button>); })}
      </div>
      {s.shifts.some((x) => x.date >= days[0] && x.date <= days[6]) && !s.published[days[0]] && days[6] >= today() && <p className="mt-2 px-1 text-[12.5px] text-sub">이 주 근무표는 아직 확정 전이에요. 바뀔 수 있어요.</p>}
      <div className="mt-4"><Seg items={[{ v: 'me', l: '내 근무' }, { v: 'all', l: '매장 전체' }]} value={view} onChange={setView} /></div>
      <Card className="mt-3">
        <div className="text-[13px] text-sub">{mdDow(sel)}</div>
        {view === 'me' ? (mine(sel) ? <><b className="num mt-1 block text-[24px] tracking-[-0.02em]">{shiftLabel(mine(sel)!)}</b><span className="text-[14px] text-sub">{mine(sel)!.position} · 휴게 {mine(sel)!.brk}분</span></> : <b className="mt-1 block text-[18px]">{isClosed(s.settings, sel) ? '매장 쉬는 날' : '쉬는 날'}</b>)
          : dayShifts.length === 0 ? <b className="mt-1 block text-[16px]">{isClosed(s.settings, sel) ? '매장 쉬는 날' : '근무자가 없어요'}</b> : (
            <div className="mt-2 space-y-2.5">{dayShifts.map((x) => { const p = s.staff.find((y) => y.id === x.staffId)!; return (
              <div key={x.id} className="flex items-center gap-3"><Avatar name={p.name} color={p.color} size={30} /><span className="flex-1 text-[15px] font-medium">{p.name}{p.id === me.id && <span className="text-sub"> (나)</span>}</span><span className="num text-[14px] text-sub">{shiftLabel(x)}</span></div>); })}</div>)}
      </Card>
      {s.settings.showHours && (
        <>
          <Title>{Number(month.slice(5))}월 내 근무</Title>
          <div className="grid grid-cols-2 gap-2">
            <Card><span className="text-[13px] text-sub">근무 시간</span><b className="mt-1 block text-[22px]">{dur(mh.min)}</b></Card>
            <Card><span className="text-[13px] text-sub">근무 일수</span><b className="mt-1 block text-[22px]">{mh.days}일</b></Card>
          </div>
        </>
      )}
      <Title>내 요청</Title>
      {reqs.length === 0 ? <Card className="text-[14px] text-sub">보낸 요청이 없어요</Card> : (
        <Card className="py-1">{reqs.map((r) => (
          <div key={r.id} className="flex items-center gap-3 border-b border-line py-3.5 last:border-0">
            <div className="flex-1"><b className="text-[15px]">{r.type} · {md(r.date)} ({DOW[parse(r.date).getDay()]})</b>{r.memo && <div className="text-[13px] text-sub">{r.memo}</div>}</div>
            <Chip tone={r.status === '승인' ? 'good' : r.status === '반려' ? 'bad' : 'warn'}>{r.status === '대기' ? '확인 중' : r.status}</Chip>
          </div>))}</Card>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="휴무·일정 요청">
        <div className="mb-4"><Seg items={[{ v: '휴무', l: '하루 쉬기' }, { v: '개인일정', l: '일부 시간만' }]} value={f.type} onChange={(v) => setF({ ...f, type: v })} /></div>
        <Field label="날짜" hint={s.settings.reqDeadline ? `다음 달 휴무는 매월 ${s.settings.reqDeadline}일까지 요청해 주세요` : undefined}><input type="date" className={inputCls} value={f.date} min={today()} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label={f.type === '휴무' ? '사유 (선택)' : '가능한 시간과 사유'}><input className={inputCls} value={f.memo} onChange={(e) => setF({ ...f, memo: e.target.value })} placeholder={f.type === '휴무' ? '예: 가족 행사' : '예: 오후 4시까지만 가능 (병원)'} /></Field>
        <Btn kind="primary" size="lg" disabled={f.type === '개인일정' && !f.memo.trim()} onClick={() => { s.addReq({ staffId: me.id, type: f.type, date: f.date, memo: f.memo.trim() }); setOpen(false); show('점장님께 요청을 보냈어요'); }}>보내기</Btn>
      </Sheet>
    </Page>
  );
}
