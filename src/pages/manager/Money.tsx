import { useEffect, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { Page } from '../../components/Shell';
import { Btn, Card, Seg } from '../../components/ui';
import { useStore, useToast } from '../../store';
import { today, dur, DOW, parse, hm, LIVE } from '../../lib/time';
import { worked } from '../../lib/derive';
import { locLabel } from '../../lib/geo';
import { api } from '../../lib/api';
import { errText } from '../../lib/supa';
import type { Att, Shift } from '../../data/seed';

const ROLE = { manager: '점장', full: '정규', part: '아르바이트', admin: '관리자' } as const;
const months = () => { const t = parse(today()); return [0, 1, 2].map((i) => { const d = new Date(t.getFullYear(), t.getMonth() - i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }); };

/** 노무사에게 보낼 월별 출퇴근 기록 (급여 금액은 다루지 않음) */
export function Records() {
  const s = useStore(); const show = useToast((x) => x.show);
  const ms = months();
  const [mon, setMon] = useState(ms[0]);
  const [data, setData] = useState<{ att: Att[]; shifts: Shift[] } | null>(LIVE ? null : { att: s.att, shifts: s.shifts });
  useEffect(() => {
    if (!LIVE) { setData({ att: s.att, shifts: s.shifts }); return; }
    let live = true; setData(null);
    api.monthRecords(mon).then((d) => { if (live) setData(d); }, (e) => { if (live) { show(errText(e)); setData({ att: [], shifts: [] }); } });
    return () => { live = false; };
  }, [mon]); // eslint-disable-line react-hooks/exhaustive-deps

  const people = s.staff.filter((x) => x.status === 'active' || x.status === 'retired');
  const d0 = today();
  // 사람별·날짜별 한 줄: 출퇴근 기록이 있거나, 지난 날 근무가 잡혀 있던 날
  const lines = people.flatMap((p) => {
    const att = (data?.att ?? []).filter((a) => a.staffId === p.id && a.date.startsWith(mon) && (a.in || a.out));
    const sh = (data?.shifts ?? []).filter((x) => x.staffId === p.id && x.date.startsWith(mon) && x.date <= d0);
    const dates = [...new Set([...att.map((a) => a.date), ...sh.map((x) => x.date)])].sort();
    return dates.map((date) => { const a = att.find((x) => x.date === date); const x = sh.find((y) => y.date === date); return { p, date, a, x, min: worked(x, a) }; });
  });
  const sum = people.map((p) => { const mine = lines.filter((l) => l.p.id === p.id); return { p, days: mine.filter((l) => l.min > 0).length, min: mine.reduce((m, l) => m + l.min, 0), open: mine.filter((l) => l.a?.in && !l.a.out && l.date < d0).length, miss: mine.filter((l) => !l.a?.in && l.x).length, edits: mine.filter((l) => l.a?.edits.length).length }; })
    .filter((r) => r.days > 0 || r.miss > 0 || r.p.status === 'active');

  // 파일 이름은 영문: 휴대폰에 따라 한글 파일 이름이 깨져 확장자 없이 받아질 수 있음
  const csv = () => {
    const esc = (v: unknown) => { const t = String(v ?? ''); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const head = ['이름', '구분', '날짜', '요일', '예정 출근', '예정 퇴근', '출근', '퇴근', '휴게(분)', '근무시간(분)', '근무시간', '출근 위치', '퇴근 위치', '비고'];
    const rows = lines.map(({ p, date, a, x, min }) => [
      p.name, ROLE[p.role], date, DOW[parse(date).getDay()], x ? hm(x.start) : '', x ? hm(x.end) : '',
      a?.in ? hm(a.in.t) : '', a?.out ? hm(a.out.t) : '', x?.brk ?? 0, min, min ? dur(min) : '',
      a?.in ? locLabel(a.in.loc) : '', a?.out ? locLabel(a.out.loc) : '',
      [!a?.in && x ? '출근 기록 없음' : '', a?.in && !a.out && date < d0 ? '퇴근 기록 없음' : '', ...(a?.edits ?? []).map((e) => `수정: ${e.reason} (원래 ${e.before.in != null ? hm(e.before.in) : '—'}~${e.before.out != null ? hm(e.before.out) : '—'})`)].filter(Boolean).join(' / '),
    ].map(esc).join(','));
    const url = URL.createObjectURL(new Blob(['﻿' + [head.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' }));
    const el = document.createElement('a'); el.href = url; el.download = `layers-attendance-${mon}.csv`; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    show('엑셀 파일을 내려받았어요 · 노무사님께 보내 주세요');
  };
  return (
    <Page back title="출퇴근 기록" sub="노무사님께 보낼 월별 출퇴근 시간">
      <Seg items={ms.map((m, i) => ({ v: m, l: `${Number(m.slice(5))}월${i === 0 ? ' (진행 중)' : ''}` }))} value={mon} onChange={setMon} />
      {!data ? <div className="flex justify-center py-12 text-sub"><Loader2 className="animate-spin" /></div> : <>
        <Card className="mt-4 py-1">{sum.length === 0 ? <p className="py-3 text-[14px] text-sub">이 달 기록이 없어요</p> : sum.map(({ p, days, min, open, miss, edits }) => (
          <div key={p.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
            <div className="min-w-0 flex-1"><b className="text-[15px]">{p.name}</b> <span className="text-[12px] text-faint">{ROLE[p.role]}{p.status === 'retired' ? ' · 퇴사' : ''}</span>
              {(open > 0 || miss > 0 || edits > 0) && <div className="text-[12.5px] text-sub">{[miss && `출근 기록 없음 ${miss}일`, open && `퇴근 기록 없음 ${open}일`, edits && `고친 기록 ${edits}건`].filter(Boolean).join(' · ')}</div>}</div>
            <div className="num text-right"><b className="text-[15px]">{dur(min)}</b><div className="text-[12px] text-faint">{days}일</div></div>
          </div>))}</Card>
        <Btn kind="primary" size="lg" className="mt-4" disabled={lines.length === 0} onClick={csv}><Download size={18} />엑셀로 내려받기</Btn>
      </>}
      <p className="mt-3 px-1 text-[12.5px] leading-relaxed text-sub">날짜별로 예정 시간, 실제 출근·퇴근 시간, 휴게, 근무시간, 누른 위치, 고친 기록의 사유가 들어가요. 전화번호와 급여 금액은 넣지 않아요. 기록이 빠진 날은 보내기 전에 일정 › 출퇴근 기록에서 고쳐 주세요.</p>
    </Page>
  );
}
