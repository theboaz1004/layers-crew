import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Link2 } from 'lucide-react';
import { Page } from '../../components/Shell';
import { Avatar, Btn, Card, Chip, Field, Row, Seg, Sheet, Title, inputCls, cx, Empty } from '../../components/ui';
import { useStore, useToast } from '../../store';
import { today, daysBetween, md, dur, won } from '../../lib/time';
import { docAlerts, monthHours, pay } from '../../lib/derive';
import type { Role } from '../../data/seed';
import { LIVE } from '../../lib/time';
import { errText } from '../../lib/supa';
import { useLive } from '../../live';

const ROLE: Record<Role, string> = { manager: '점장', full: '정규', part: '아르바이트', admin: '관리자' };

export function StaffList() {
  const s = useStore(); const show = useToast((x) => x.show);
  const pending = s.staff.filter((x) => x.status === 'pending');
  const active = s.staff.filter((x) => x.status === 'active');
  const retired = s.staff.filter((x) => x.status === 'retired');
  const alerts = docAlerts(s.staff);
  const [ap, setAp] = useState<string | null>(null);
  const [f, setF] = useState<{ role: Role; wage: string }>({ role: 'part', wage: '10320' });
  const target = s.staff.find((x) => x.id === ap);
  const isAdmin = useLive((x) => !!x.me?.isAdmin); const canMgr = !LIVE || isAdmin; // 점장 권한은 관리자만 줄 수 있다
  return (
    <Page title="직원" right={<Link to="/m/more/join"><Btn kind="soft" size="sm"><Link2 size={15} />가입 링크</Btn></Link>}>
      {pending.length > 0 && <>
        <Title>가입 승인 대기 {pending.length}</Title>
        <div className="space-y-2">{pending.map((p) => (
          <Card key={p.id} className="flex items-center gap-3 p-4">
            <Avatar name={p.name} color={p.color} size={40} />
            <div className="min-w-0 flex-1"><b className="text-[15px]">{p.name}</b><div className="num text-[13px] text-sub">{p.phone} · {p.appliedAt?.slice(5).replace('-', '.')} 신청</div></div>
            <Btn kind="soft" size="sm" onClick={() => { s.reject(p.id); show('거절했어요'); }}>거절</Btn>
            <Btn kind="primary" size="sm" onClick={() => { setF({ role: 'part', wage: '10320' }); setAp(p.id); }}>승인</Btn>
          </Card>))}</div>
      </>}
      {alerts.length > 0 && <>
        <Title>서류 확인</Title>
        <Card className="py-1">{alerts.map((a, i) => (
          <Row key={i} onClick={undefined} left={<span className="flex items-center gap-2"><Avatar name={a.s.name} color={a.s.color} size={24} />{a.s.name} · {a.kind}</span>}
            right={a.days === -999 ? <Chip tone="bad">등록 필요</Chip> : <Chip tone={a.days <= 7 ? 'bad' : 'warn'}>{a.days < 0 ? `${-a.days}일 지남` : `${a.days}일 남음`}</Chip>} />))}</Card>
        <p className="mt-2 px-1 text-[12.5px] text-faint">만료 30일 전과 7일 전에 점장에게 알림이 가요.</p>
      </>}
      <Title>함께 일하는 사람 {active.length}</Title>
      <Card className="py-1">{active.map((p) => (
        <Link key={p.id} to={`/m/staff/${p.id}`} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
          <Avatar name={p.name} color={p.color} size={38} />
          <div className="min-w-0 flex-1"><b className="text-[15px]">{p.name}</b><div className="text-[13px] text-sub">{ROLE[p.role]} · {p.joinedAt ? `${md(p.joinedAt)} 입사` : ''}</div></div>
          {!p.wage && <Chip tone="warn">급여 미설정</Chip>}
          {alerts.some((a) => a.s.id === p.id) && <i className="h-2 w-2 rounded-full bg-warn" />}
        </Link>))}</Card>
      {retired.length > 0 && <><Title>퇴사 {retired.length}</Title><Card className="py-1">{retired.map((p) => <Row key={p.id} left={p.name} sub={`${p.retiredAt} 퇴사 · 근무 기록 3년 보관`} />)}</Card></>}
      <Sheet open={!!target} onClose={() => setAp(null)} title={target ? `${target.name}님 승인` : ''}>
        <div className="mb-4"><Seg items={[{ v: 'part', l: '아르바이트' }, { v: 'full', l: '정규' }, ...(canMgr ? [{ v: 'manager' as const, l: '점장' }] : [])]} value={f.role} onChange={(v) => setF({ role: v, wage: v === 'part' ? '10320' : v === 'manager' ? '3000000' : '2300000' })} /></div>
        <p className="mb-4 text-[13px] text-sub">승인하면 {target?.name}님이 바로 앱을 쓸 수 있어요. 시급·월급은 승인 뒤 직원 정보에서 따로 정해요.</p>
        <Btn kind="primary" size="lg" onClick={() => { if (!target) return; s.approve(target.id, f.role, 0); setAp(null); show(`${target.name}님을 승인했어요`); }}>승인하기</Btn>
      </Sheet>
    </Page>
  );
}

export function StaffDetail() {
  const { id = '' } = useParams(); const nav = useNavigate();
  const s = useStore(); const show = useToast((x) => x.show);
  const p = s.staff.find((x) => x.id === id);
  const [temp, setTemp] = useState<string | null>(null);
  const [bye, setBye] = useState(false);
  const isAdminD = useLive((x) => !!x.me?.isAdmin) || !LIVE;
  if (!p) return <Page back title="직원"><Empty>찾을 수 없어요</Empty></Page>;
  const tr = s.training[p.id] ?? {};
  const mh = monthHours(p.id, s.shifts, s.att, today().slice(0, 7));
  const date = (label: string, key: 'healthCert' | 'contract' | 'probationEnd') => {
    const v = p[key]; const n = v ? daysBetween(today(), v) : null;
    return (
      <div className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
        <span className="flex-1 text-[15px]">{label}</span>
        {n != null && n <= 30 && <Chip tone={n <= 7 ? 'bad' : 'warn'}>{n < 0 ? '만료' : `${n}일`}</Chip>}
        <input type="date" className="h-10 rounded-xl bg-bg px-2 text-[14px]" value={v ?? ''} onChange={(e) => s.updateStaff({ ...p, [key]: e.target.value || undefined })} aria-label={`${label} 날짜`} />
      </div>
    );
  };
  return (
    <Page back>
      <div className="flex items-center gap-4"><Avatar name={p.name} color={p.color} size={60} /><div><h1 className="text-[24px] font-bold">{p.name}</h1><span className="text-[14px] text-sub">{ROLE[p.role]} · {p.phone}</span></div></div>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Card className="p-4"><span className="text-[13px] text-sub">이번 달 근무</span><b className="mt-1 block text-[20px]">{dur(mh.min)}</b><span className="text-[12px] text-faint">{mh.days}일</span></Card>
        <Card className="p-4"><span className="text-[13px] text-sub">예상 급여 (참고)</span><b className="num mt-1 block text-[20px]">{p.wage ? won(pay(p, mh.min)) : '—'}</b><span className="text-[12px] text-faint">{!p.wage ? '급여 미설정' : p.role === 'part' ? `시급 ${p.wage.toLocaleString()}원` : '월급'}</span></Card>
      </div>
      <Title>급여 <span className="text-[13px] font-medium text-sub">직원에게는 보이지 않아요</span></Title>
      <WageBox p={p} />
      <Title>서류</Title>
      <Card className="py-1">{date('보건증 만료', 'healthCert')}{date('근로계약 종료', 'contract')}{date('수습 종료', 'probationEnd')}</Card>
      <Btn kind="soft" size="sm" className="mt-2" onClick={() => show(LIVE ? '사진 올리기는 다음 단계에서 열어요' : '체험판에서는 사진을 저장하지 않아요')}>계약서·보건증 사진 올리기</Btn>
      <Title>교육 진도 <span className="text-[13px] font-medium text-sub">{Object.keys(tr).length}/{s.stages.length}</span></Title>
      <Card className="py-1">{s.stages.map((st) => { const ok = !!tr[st.id]; return (
        <button key={st.id} onClick={() => s.toggleStage(p.id, st.id, s.who.staffId)} className="flex w-full items-center gap-3 border-b border-line py-3 text-left last:border-0">
          <span className={cx('flex h-7 w-7 items-center justify-center rounded-full', ok ? 'bg-brand text-brand-ink' : 'border-2 border-line text-transparent')}><Check size={15} strokeWidth={3} /></span>
          <span className="flex-1 text-[15px]">{st.name}</span><span className="text-[12px] text-faint">{ok ? `${md(tr[st.id].at)} 통과` : st.group}</span>
        </button>); })}</Card>
      <Title>계정</Title>
      <div className="space-y-2">
        {(p.role !== 'manager' || isAdminD) && <Btn kind="soft" size="lg" onClick={() => Promise.resolve(s.resetPw(p.id)).then(setTemp, (e) => show(errText(e)))}>비밀번호 초기화</Btn>}
        {(p.role !== 'manager' || (LIVE && isAdminD)) && <Btn kind="danger" size="lg" onClick={() => setBye(true)}>퇴사 처리</Btn>}
      </div>
      <Sheet open={!!temp} onClose={() => setTemp(null)} title="임시 비밀번호">
        <div className="num rounded-3xl bg-surface py-6 text-center text-[36px] font-bold tracking-[.2em]">{temp}</div>
        <p className="mt-3 text-[14px] leading-relaxed text-sub">{p.name}님에게 이 번호를 알려 주세요. 이 번호로 들어오면 새 비밀번호를 정하게 돼요.</p>
        <Btn kind="primary" size="lg" className="mt-4" onClick={() => { navigator.clipboard?.writeText(temp ?? '').catch(() => {}); show('복사했어요'); }}>번호 복사</Btn>
      </Sheet>
      <Sheet open={bye} onClose={() => setBye(false)} title={`${p.name}님 퇴사 처리`}>
        <p className="text-[14px] leading-relaxed text-sub">바로 앱에 들어올 수 없게 되고, 앞으로 잡힌 근무는 지워져요. 근무 기록과 급여 자료는 법에 따라 3년 동안 보관해요.</p>
        <Btn kind="danger" size="lg" className="mt-5" onClick={() => { s.retire(p.id); setBye(false); show('퇴사 처리했어요'); nav('/m/staff'); }}>퇴사 처리하기</Btn>
      </Sheet>
    </Page>
  );
}

function WageBox({ p }: { p: import('../../data/seed').Staff }) {
  const s = useStore(); const show = useToast((x) => x.show);
  const [v, setV] = useState(p.wage ? String(p.wage) : '');
  const part = p.role === 'part';
  return (
    <Card>
      <Field label={part ? '시급 (원)' : '월급 (원)'} hint={part ? '2026년 최저시급 10,320원' : undefined}>
        <input className={inputCls} inputMode="numeric" value={v} placeholder={part ? '예: 10320' : '예: 2500000'} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} />
      </Field>
      <Btn kind="primary" disabled={!v || Number(v) === p.wage} onClick={() => { s.updateStaff({ ...p, wage: Number(v) }); show('급여를 저장했어요'); }}>저장</Btn>
    </Card>
  );
}
