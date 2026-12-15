import { useNavigate } from 'react-router-dom';
import { Page } from '../components/Shell';
import { Btn, Card, Chip } from '../components/ui';
import { useStore } from '../store';
import { today, man } from '../lib/time';
import { laborCost, docAlerts, flagOf } from '../lib/derive';

export default function Owner() {
  const s = useStore(); const nav = useNavigate();
  const mon = today().slice(0, 7);
  const lc = laborCost(s.staff, s.shifts, s.att, mon, today());
  const sales = Object.entries(s.sales).filter(([d]) => d.startsWith(mon) && d <= today()).reduce((a, [, v]) => a + v, 0);
  const ratio = sales ? lc.cost / sales : null;
  let late = 0, absent = 0, outside = 0;
  for (const sh of s.shifts) { if (!sh.date.startsWith(mon) || sh.date >= today()) continue; const a = s.att.find((x) => x.staffId === sh.staffId && x.date === sh.date); const f = flagOf(sh, a); if (f === '지각') late++; if (f === '미출근') absent++; if (a && ((a.in && a.in.loc.kind === 'outside') || (a.out && a.out.loc.kind === 'outside'))) outside++; }
  const docs = docAlerts(s.staff).filter((d) => d.days <= 7);
  const active = s.staff.filter((x) => x.status === 'active').length;
  const ex = [ratio != null && ratio > s.settings.laborTarget && `인건비 비율 ${(ratio * 100).toFixed(1)}% · 목표 ${Math.round(s.settings.laborTarget * 100)}% 초과`, ...docs.map((d) => d.days === -999 ? `${d.s.name} ${d.kind}` : `${d.s.name} ${d.kind} ${d.days < 0 ? '만료' : `${d.days}일 남음`}`)].filter(Boolean) as string[];
  const Stat = ({ l, v, sub }: { l: string; v: string; sub?: string }) => <div><span className="text-[13px] text-sub">{l}</span><b className="num mt-0.5 block text-[22px] tracking-[-0.02em]">{v}</b>{sub && <span className="text-[12px] text-faint">{sub}</span>}</div>;
  return (
    <Page tabs={false}>
      <div className="text-[13px] font-bold tracking-[.3em] text-sub">LAYERS · 대표님 요약</div>
      <h1 className="mt-2 text-[27px] font-bold tracking-[-0.03em]">{Number(mon.slice(5))}월 직원 운영</h1>
      <p className="mt-1 text-[14px] text-sub">{lc.elapsed}일까지 · 매월 1일 알림으로 받아요</p>
      <Card className="mt-6 grid grid-cols-2 gap-5">
        <Stat l="인건비" v={man(lc.cost)} sub="오늘까지 참고값" />
        <Stat l="인건비 비율" v={ratio == null ? '—' : `${(ratio * 100).toFixed(1)}%`} sub={ratio == null ? '매출 입력 전' : `목표 ${Math.round(s.settings.laborTarget * 100)}%`} />
        <Stat l="함께 일하는 사람" v={`${active}명`} />
        <Stat l="지각 · 미출근" v={`${late} · ${absent}건`} sub={`매장 밖 출퇴근 ${outside}건`} />
      </Card>
      <h2 className="mb-2.5 mt-7 px-1 text-[17px] font-bold">챙길 일</h2>
      {ex.length === 0 ? <Card className="text-[14px] text-sub">이번 달은 따로 챙길 일이 없어요</Card> : <Card className="py-1">{ex.map((e) => <div key={e} className="flex items-center gap-2 border-b border-line py-3 text-[14.5px] last:border-0"><Chip tone="warn">확인</Chip>{e}</div>)}</Card>}
      <p className="mt-6 px-1 text-[13px] leading-relaxed text-sub">대표님은 앱을 열 필요가 없어요. 매월 1일 이 요약 한 장이 알림으로 오고, 기준을 넘는 일이 생길 때만 따로 알려 드려요. 사닥다리 시스템의 "레이어스" 버튼을 누르면 이 화면이 열려요.</p>
      <Btn kind="soft" size="lg" className="mt-6" onClick={() => nav('/')}>처음으로</Btn>
    </Page>
  );
}
