import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Page } from '../../components/Shell';
import { Avatar, Btn, Card, Seg, Title, Row, Chip, cx } from '../../components/ui';
import { useStore, useToast } from '../../store';
import { today, daysBetween, md } from '../../lib/time';

export default function Me() {
  const s = useStore(); const nav = useNavigate(); const show = useToast((x) => x.show);
  const me = s.staff.find((x) => x.id === s.who.staffId)!;
  const tr = s.training[me.id] ?? {};
  const doc = (label: string, date?: string) => { if (!date) return <Row left={label} right={<Chip tone="bad">미등록</Chip>} />; const n = daysBetween(today(), date); return <Row left={label} right={<span className="flex items-center gap-2">{n <= 30 && <Chip tone={n <= 7 ? 'bad' : 'warn'}>{n < 0 ? '만료' : `${n}일 남음`}</Chip>}<span className="text-sub">{md(date)}까지</span></span>} />; };
  return (
    <Page back title="내 정보">
      <div className="flex items-center gap-4"><Avatar name={me.name} color={me.color} size={56} /><div><b className="block text-[20px]">{me.name}</b><span className="text-[14px] text-sub">{me.role === 'manager' ? '점장' : me.role === 'full' ? '정규' : '아르바이트'} · {me.phone}</span></div></div>
      <Title>교육 진도</Title>
      <Card className="py-1">{s.stages.map((st) => { const ok = !!tr[st.id]; return (
        <div key={st.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
          <span className={cx('flex h-6 w-6 items-center justify-center rounded-full', ok ? 'bg-brand text-brand-ink' : 'bg-surface2 text-transparent')}><Check size={14} strokeWidth={3} /></span>
          <span className={cx('flex-1 text-[15px]', !ok && 'text-sub')}>{st.name}</span><span className="text-[12px] text-faint">{st.group}</span>
        </div>); })}</Card>
      <Title>서류</Title>
      <Card className="py-1">{doc('보건증', me.healthCert)}{doc('근로계약서', me.contract)}</Card>
      <Title>체험판 설정</Title>
      <Card>
        <span className="text-[13px] text-sub">출근 버튼을 누를 때 위치를 이렇게 가정해요</span>
        <div className="mt-2"><Seg items={[{ v: 'store', l: '매장 안' }, { v: 'outside', l: '매장 밖' }, { v: 'real', l: '실제 위치' }]} value={s.settings.demoLoc} onChange={(v) => s.setSettings({ demoLoc: v })} /></div>
      </Card>
      <div className="mt-6 space-y-2">
        <Btn kind="soft" size="lg" onClick={() => show('체험판에서는 비밀번호를 바꾸지 않아요')}>비밀번호 바꾸기</Btn>
        <Btn kind="ghost" size="lg" onClick={() => { s.login({ role: 'guest', staffId: '' }); nav('/'); }}>로그아웃</Btn>
      </div>
    </Page>
  );
}
