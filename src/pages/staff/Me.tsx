import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Page } from '../../components/Shell';
import { Avatar, Btn, Card, Seg, Title, Row, Chip, Sheet, Field, inputCls, cx } from '../../components/ui';
import { api } from '../../lib/api';
import { errText } from '../../lib/supa';
import { useStore, useToast } from '../../store';
import { today, daysBetween, md, LIVE } from '../../lib/time';

export default function Me() {
  const s = useStore(); const nav = useNavigate(); const show = useToast((x) => x.show);
  const me = s.staff.find((x) => x.id === s.who.staffId)!;
  const [pw, setPw] = useState(false);
  const tr = s.training[me.id] ?? {};
  const doc = (label: string, date?: string) => { if (!date) return <Row left={label} right={<Chip tone="bad">미등록</Chip>} />; const n = daysBetween(today(), date); return <Row left={label} right={<span className="flex items-center gap-2">{n <= 30 && <Chip tone={n <= 7 ? 'bad' : 'warn'}>{n < 0 ? '만료' : `${n}일 남음`}</Chip>}<span className="text-sub">{md(date)}까지</span></span>} />; };
  return (
    <Page back title="내 정보">
      <div className="flex items-center gap-4"><Avatar name={me.name} color={me.color} size={56} /><div><b className="block text-[20px]">{me.name}</b><span className="text-[14px] text-sub">{me.role === 'admin' ? '관리자' : me.role === 'manager' ? '점장' : me.role === 'full' ? '정규' : '아르바이트'} · {me.phone}</span></div></div>
      <Title>교육 진도</Title>
      <Card className="py-1">{s.stages.map((st) => { const ok = !!tr[st.id]; return (
        <div key={st.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
          <span className={cx('flex h-6 w-6 items-center justify-center rounded-full', ok ? 'bg-brand text-brand-ink' : 'bg-surface2 text-transparent')}><Check size={14} strokeWidth={3} /></span>
          <span className={cx('flex-1 text-[15px]', !ok && 'text-sub')}>{st.name}</span><span className="text-[12px] text-faint">{st.group}</span>
        </div>); })}</Card>
      <Title>서류</Title>
      <Card className="py-1">{doc('보건증', me.healthCert)}{doc('근로계약서', me.contract)}</Card>
      {!LIVE && <><Title>체험판 설정</Title>
      <Card>
        <span className="text-[13px] text-sub">출근 버튼을 누를 때 위치를 이렇게 가정해요</span>
        <div className="mt-2"><Seg items={[{ v: 'store', l: '매장 안' }, { v: 'outside', l: '매장 밖' }, { v: 'real', l: '실제 위치' }]} value={s.settings.demoLoc} onChange={(v) => s.setSettings({ demoLoc: v })} /></div>
      </Card></>}
      <div className="mt-6 space-y-2">
        <Btn kind="soft" size="lg" onClick={() => LIVE ? setPw(true) : show('체험판에서는 비밀번호를 바꾸지 않아요')}>비밀번호 바꾸기</Btn>
        <Btn kind="ghost" size="lg" onClick={() => { s.login({ role: 'guest', staffId: '' }); nav('/'); }}>로그아웃</Btn>
      </div>
      <PwSheet open={pw} onClose={() => setPw(false)} />
    </Page>
  );
}

function PwSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const show = useToast((x) => x.show);
  const [f, setF] = useState({ a: '', b: '' }); const [busy, setBusy] = useState(false);
  const ok = f.a.length >= 6 && f.a === f.b;
  return (
    <Sheet open={open} onClose={onClose} title="비밀번호 바꾸기">
      <Field label="새 비밀번호 (6자 이상)"><input className={inputCls} type="password" value={f.a} onChange={(e) => setF({ ...f, a: e.target.value })} autoComplete="new-password" /></Field>
      <Field label="한 번 더" hint={f.b && f.a !== f.b ? '비밀번호가 서로 달라요' : undefined}><input className={inputCls} type="password" value={f.b} onChange={(e) => setF({ ...f, b: e.target.value })} autoComplete="new-password" /></Field>
      <Btn kind="primary" size="lg" disabled={!ok || busy} onClick={async () => { setBusy(true); try { await api.changePassword(f.a); show('비밀번호를 바꿨어요'); setF({ a: '', b: '' }); onClose(); } catch (e) { show(errText(e)); } finally { setBusy(false); } }}>저장</Btn>
    </Sheet>
  );
}
