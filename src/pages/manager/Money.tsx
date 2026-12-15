import { useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { Page } from '../../components/Shell';
import { Btn, Card, Seg, Sheet, Title, Field, inputCls, Demo } from '../../components/ui';
import { useStore, useToast } from '../../store';
import { today, dur, won, man, DOW, parse, md, LIVE } from '../../lib/time';
import { monthHours, pay, laborCost } from '../../lib/derive';

const ROLE = { manager: '점장', full: '정규', part: '알바', admin: '관리자' } as const;
export function Payroll() {
  const s = useStore(); const show = useToast((x) => x.show);
  const [mon, setMon] = useState(today().slice(0, 7));
  const people = s.staff.filter((x) => x.status === 'active' || x.status === 'retired');
  const rows = people.map((p) => { const h = monthHours(p.id, s.shifts, s.att, mon); return { p, h, amt: pay(p, h.min) }; }).filter((r) => r.h.min > 0 || r.p.status === 'active');
  const csv = () => {
    const head = ['이름', '구분', '근무일', '근무시간(분)', '근무시간', '시급/월급', '예상 금액(참고)', '수정된 기록'];
    const lines = rows.map(({ p, h, amt }) => [p.name, ROLE[p.role], h.days, h.min, (h.min / 60).toFixed(1), p.wage || '미설정', p.wage ? Math.round(amt) : '', s.att.filter((a) => a.staffId === p.id && a.date.startsWith(mon) && a.edits.length).length].join(','));
    const url = URL.createObjectURL(new Blob(['﻿' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `레이어스_급여자료_${mon}.csv`; a.click(); URL.revokeObjectURL(url);
    show('엑셀 파일을 내려받았어요');
  };
  return (
    <Page back title="급여 자료" sub="세무사에게 넘길 월별 근무 기록">
      <Seg items={[{ v: '2026-12', l: '12월 (진행 중)' }, { v: '2026-11', l: '11월' }]} value={mon} onChange={setMon} />
      <Card className="mt-4 py-1">{rows.map(({ p, h, amt }) => (
        <div key={p.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
          <div className="min-w-0 flex-1"><b className="text-[15px]">{p.name}</b> <span className="text-[12px] text-faint">{ROLE[p.role]}{p.status === 'retired' ? ' · 퇴사' : ''}</span><div className="text-[13px] text-sub">{h.days}일 · {dur(h.min)}</div></div>
          <div className="num text-right"><b className="text-[15px]">{p.wage ? won(amt) : '—'}</b><div className="text-[12px] text-faint">{!p.wage ? '급여 미설정' : p.role === 'part' ? `시급 ${p.wage.toLocaleString()}` : '월급'}</div></div>
        </div>))}</Card>
      <Btn kind="primary" size="lg" className="mt-4" onClick={csv}><Download size={18} />엑셀로 내려받기</Btn>
      <Demo>금액은 참고값이에요. 주휴수당·가산수당·공제는 세무사 기준으로 계산해요. 엑셀에는 직원별 근무일, 근무시간, 수정된 기록 수가 들어가요. 직원에게 근무시간·예상 급여를 보일지는 설정에서 정해요.</Demo>
    </Page>
  );
}

export function Labor() {
  const s = useStore(); const show = useToast((x) => x.show);
  const mon = today().slice(0, 7);
  const lc = laborCost(s.staff, s.shifts, s.att, mon, today());
  const sales = Object.entries(s.sales).filter(([d]) => d.startsWith(mon) && d <= today()).reduce((a, [, v]) => a + v, 0);
  const ratio = sales ? lc.cost / sales : null;
  const [open, setOpen] = useState<string | null>(null); const [val, setVal] = useState('');
  const days = Array.from({ length: lc.elapsed }, (_, i) => `${mon}-${String(lc.elapsed - i).padStart(2, '0')}`);
  return (
    <Page back title="인건비 비율" sub={`${Number(mon.slice(5))}월 ${lc.elapsed}일까지`}>
      <div className="rounded-[28px] bg-surface p-6">
        <span className="text-[14px] text-sub">인건비 ÷ 매출</span>
        <b className="num mt-1 block text-[44px] leading-none tracking-[-0.03em]">{ratio == null ? '—' : `${(ratio * 100).toFixed(1)}%`}</b>
        {ratio != null && <div className="mt-4"><div className="relative h-2 rounded-full bg-surface2"><i className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, ratio / 0.5 * 100)}%`, background: ratio > s.settings.laborTarget ? 'var(--warn)' : 'var(--brand)' }} /><i className="absolute -top-1 bottom-[-4px] w-0.5 bg-ink" style={{ left: `${s.settings.laborTarget / 0.5 * 100}%` }} /></div><div className="mt-1.5 text-[12px] text-sub">목표 {Math.round(s.settings.laborTarget * 100)}% 이하</div></div>}
        <div className="mt-5 grid grid-cols-2 gap-3 text-[14px]"><div><span className="text-sub">인건비</span><b className="num block text-[18px]">{man(lc.cost)}</b></div><div><span className="text-sub">매출 (토스 POS)</span><b className="num block text-[18px]">{sales ? man(sales) : '입력 전'}</b></div></div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Btn kind="primary" onClick={() => { setVal(''); setOpen(today()); }}>오늘 매출 넣기</Btn>
        <label className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-surface2 text-[14px] font-semibold"><Upload size={16} />토스 엑셀 올리기<input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { if (e.target.files?.length) show(LIVE ? '토스 엑셀은 실제 파일 모양을 확인한 뒤 읽게 할게요 · 지금은 숫자로 넣어 주세요' : '체험판에서는 파일을 읽지 않아요 · 실제 운영에서 일별 합계를 가져와요'); e.target.value = ''; }} /></label>
      </div>
      <Title>일별 매출</Title>
      <Card className="py-1">{days.map((d) => (
        <button key={d} onClick={() => { setVal(s.sales[d] ? String(s.sales[d]) : ''); setOpen(d); }} className="flex w-full items-center justify-between border-b border-line py-3 text-left last:border-0">
          <span className="text-[15px]">{md(d)} <span className="text-sub">{DOW[parse(d).getDay()]}</span></span><b className="num text-[15px]">{s.sales[d] ? won(s.sales[d]) : <span className="font-normal text-faint">넣기</span>}</b>
        </button>))}</Card>
      <Demo>매출은 토스 POS 앱의 하루 합계만 넣으면 돼요. 넣지 않으면 이 화면과 대표님 요약에서 인건비 비율이 빠져요.</Demo>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? `${md(open)} 매출` : ''}>
        <Field label="토스 POS 하루 매출 합계 (원)"><input className={inputCls} inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value.replace(/\D/g, ''))} autoFocus /></Field>
        <Btn kind="primary" size="lg" disabled={!val} onClick={() => { if (open) s.setSales(open, Number(val)); setOpen(null); show('저장했어요'); }}>저장</Btn>
      </Sheet>
    </Page>
  );
}
