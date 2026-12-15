import { Link } from 'react-router-dom';
import { ChevronRight, UserPlus, BellRing, CalendarClock, FileWarning } from 'lucide-react';
import { Page } from '../../components/Shell';
import { Avatar, Card, Chip, Title } from '../../components/ui';
import { useStore } from '../../store';
import { useNow } from '../../lib/useNow';
import { DOW, hm, today, ymd, addDays, now, LIVE } from '../../lib/time';
import { locLabel } from '../../lib/geo';
import { flagOf, flagTone, docAlerts, lateMin } from '../../lib/derive';
import { PushCard } from '../../components/PushCard';
import { useLive } from '../../live';

export default function ManagerHome() {
  const t = useNow(); const s = useStore();
  const me = s.staff.find((x) => x.id === s.who.staffId)!;
  const d = today();
  const pending = s.staff.filter((x) => x.status === 'pending');
  const shifts = s.shifts.filter((x) => x.date === d).sort((a, b) => a.start - b.start);
  const rows = shifts.map((sh) => { const a = s.att.find((x) => x.staffId === sh.staffId && x.date === d); return { sh, a, f: flagOf(sh, a), p: s.staff.find((x) => x.id === sh.staffId)! }; });
  const missing = rows.filter((r) => r.f === '미출근');
  const reqs = s.reqs.filter((r) => r.status === '대기');
  const docs = docAlerts(s.staff).filter((x) => x.days <= 14);
  const outside = s.att.filter((a) => a.date >= ymd(addDays(now(), -7)) && ((a.in && a.in.loc.kind !== 'store') || (a.out && a.out.loc.kind !== 'store')));
  const imp = s.notices.find((n) => n.important);
  const active = s.staff.filter((x) => x.status === 'active');
  const isAdmin = useLive((x) => !!x.me?.isAdmin);
  const alerts = [
    pending.length > 0 && { to: '/m/staff', icon: UserPlus, tone: 'brand', t: `가입 승인 대기 ${pending.length}명`, d: pending.map((p) => p.name).join(', ') },
    missing.length > 0 && { to: '/m/schedule?tab=att', icon: BellRing, tone: 'bad', t: `미출근 ${missing.length}명`, d: missing.map((r) => `${r.p.name} ${hm(r.sh.start)} 근무 · 직원에게 알림 ${(s.att.find((a) => a.staffId === r.p.id && a.date === d)?.reminded ?? []).filter((x) => !x.includes('점장')).length}회 보냄`).join(', ') },
    s.fixes.some((f) => f.status === '대기') && { to: '/m/schedule?tab=req', icon: CalendarClock, tone: 'warn', t: `기록 수정 요청 ${s.fixes.filter((f) => f.status === '대기').length}건`, d: s.fixes.filter((f) => f.status === '대기').map((f) => `${s.staff.find((x) => x.id === f.staffId)?.name} ${f.date.slice(5).replace('-', '.')}`).join(', ') },
    reqs.length > 0 && { to: '/m/schedule?tab=req', icon: CalendarClock, tone: 'warn', t: `휴무·일정 요청 ${reqs.length}건`, d: reqs.map((r) => `${s.staff.find((x) => x.id === r.staffId)?.name} ${r.type}`).join(', ') },
    docs.length > 0 && { to: '/m/staff', icon: FileWarning, tone: 'warn', t: `서류 확인 ${docs.length}건`, d: docs.slice(0, 2).map((x) => `${x.s.name} ${x.kind}${x.days > -999 ? ` ${x.days < 0 ? '만료' : x.days + '일'}` : ''}`).join(', ') },
  ].filter(Boolean) as Array<{ to: string; icon: typeof UserPlus; tone: string; t: string; d: string }>;
  const toneCls: Record<string, string> = { brand: 'bg-brand-soft text-brand-text', bad: 'bg-bad-soft text-bad', warn: 'bg-warn-soft text-warn', muted: 'bg-surface2 text-sub' };
  return (
    <Page title="오늘" sub={`${t.getMonth() + 1}월 ${t.getDate()}일 ${DOW[t.getDay()]}요일 · ${hm(t.getHours() * 60 + t.getMinutes())} 기준`} right={<Avatar name={me.name} color={me.color} size={38} />}>
      {LIVE && !isAdmin && <PushCard who="manager" />}
      {alerts.length > 0 && <div className="space-y-2">{alerts.map((a) => (
        <Link key={a.t} to={a.to} className="flex items-center gap-3.5 rounded-3xl bg-surface px-4 py-3.5">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${toneCls[a.tone]}`}><a.icon size={19} /></span>
          <span className="min-w-0 flex-1"><b className="block text-[15px]">{a.t}</b><span className="block truncate text-[13px] text-sub">{a.d}</span></span>
          <ChevronRight size={18} className="text-faint" />
        </Link>))}</div>}

      <Title action={<Link to="/m/schedule?tab=att">출퇴근 기록</Link>}>오늘 근무 {shifts.length}명</Title>
      <Card className="py-1">{rows.map(({ sh, a, f, p }) => (
        <div key={sh.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
          <Avatar name={p.name} color={p.color} size={34} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5"><b className="text-[15px]">{p.name}</b><span className="text-[12px] text-faint">{sh.position}</span></div>
            <div className="num text-[13px] text-sub">{hm(sh.start)}–{hm(sh.end)}{a?.in && <> · 출근 {hm(a.in.t)} <span className={a.in.loc.kind === 'store' ? '' : 'font-semibold text-warn'}>{locLabel(a.in.loc)}</span></>}</div>
          </div>
          <Chip tone={flagTone(f)}>{f === '지각' ? `지각 ${lateMin(sh, a)}분` : f}</Chip>
        </div>))}</Card>

      <Title action={<Link to="/m/more/checklists">관리</Link>}>체크리스트</Title>
      <div className="grid grid-cols-2 gap-2">{s.tpls.map((tp) => { const run = s.runs[`${d}|${tp.id}`] ?? {}; const n = Object.keys(run).length; return (
        <Link key={tp.id} to={`/m/check/${tp.id}`} className="rounded-3xl bg-surface p-4">
          <span className="text-[13px] text-sub">{tp.name}</span>
          <b className="num mt-1 block text-[22px]">{n}<span className="text-[15px] text-faint">/{tp.items.length}</span></b>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface2"><i className="block h-full rounded-full bg-brand" style={{ width: `${(n / tp.items.length) * 100}%` }} /></div>
          <span className="mt-2 block text-[12px] text-faint">{n === tp.items.length ? '모두 끝남' : tp.when}</span>
        </Link>); })}</div>

      {imp && <>
        <Title action={<Link to="/m/more/notices">공지</Link>}>중요 공지 확인</Title>
        <Card>
          <b className="text-[15px]">{imp.title}</b>
          <div className="mt-1 text-[13px] text-sub">{active.filter((p) => imp.readBy.includes(p.id)).length}/{active.length}명 확인</div>
          <div className="mt-3 flex flex-wrap gap-1.5">{active.filter((p) => !imp.readBy.includes(p.id)).map((p) => <Chip key={p.id} tone="warn">{p.name} 안 읽음</Chip>)}</div>
        </Card>
      </>}

      {outside.length > 0 && <>
        <Title>매장 밖 출퇴근 · 최근 7일</Title>
        <Card className="py-1">{outside.slice(0, 4).map((a) => { const p = s.staff.find((x) => x.id === a.staffId)!; const bad = a.in && a.in.loc.kind !== 'store' ? a.in : a.out!; return (
          <div key={a.staffId + a.date} className="flex items-center justify-between border-b border-line py-3 text-[14px] last:border-0"><span><b>{p.name}</b> <span className="text-sub">{a.date.slice(5).replace('-', '.')} {a.in === bad ? '출근' : '퇴근'} {hm(bad.t)}</span></span><Chip tone={bad.loc.kind === 'outside' ? 'warn' : 'muted'}>{locLabel(bad.loc)}</Chip></div>); })}</Card>
      </>}
    </Page>
  );
}
