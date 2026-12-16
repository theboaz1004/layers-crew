import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { Minus, Plus, Copy, Share2, MapPin, X } from 'lucide-react';
import { Page } from '../../components/Shell';
import { Btn, Card, Field, Title, Toggle, inputCls, cx, Seg } from '../../components/ui';
import { useStore, useToast } from '../../store';
import { reminderText } from '../../lib/derive';

const WEEK = ['월', '화', '수', '목', '금', '토', '일'];
function Line({ t, d, children }: { t: string; d?: string; children: React.ReactNode }) {
  return <div className="flex items-center gap-3 border-b border-line py-3.5 last:border-0"><div className="flex-1"><b className="block text-[15px] font-semibold">{t}</b>{d && <span className="text-[13px] text-sub">{d}</span>}</div>{children}</div>;
}
function Pick({ opts, value, onChange, fmt }: { opts: number[]; value: number[]; onChange: (v: number[]) => void; fmt: (n: number) => string }) {
  return <div className="flex flex-wrap gap-1.5">{opts.map((o) => { const on = value.includes(o); return <button key={o} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o].sort((a, b) => a - b))} className={cx('h-9 rounded-full px-3.5 text-[13px] font-semibold', on ? 'bg-ink text-bg' : 'bg-bg text-sub')}>{fmt(o)}</button>; })}</div>;
}
export function MinStaff() {
  const s = useStore(); const closed = s.settings.closedDays ?? [];
  return <div className="grid grid-cols-7 gap-1">{WEEK.map((w, i) => closed.includes(i) ? (
    <div key={w} className="flex flex-col items-center justify-center rounded-2xl bg-surface2 py-2"><span className="text-[12px] text-sub">{w}</span><b className="mt-2 text-[13px] text-faint">휴무</b></div>
  ) : (
    <div key={w} className="flex flex-col items-center rounded-2xl bg-bg py-2">
      <span className="text-[12px] text-sub">{w}</span>
      <button className="p-1 text-sub" aria-label={`${w} 늘리기`} onClick={() => { const m = [...s.settings.minStaff]; m[i] = Math.min(9, m[i] + 1); s.setSettings({ minStaff: m }); }}><Plus size={15} /></button>
      <b className="num text-[18px]">{s.settings.minStaff[i]}</b>
      <button className="p-1 text-sub" aria-label={`${w} 줄이기`} onClick={() => { const m = [...s.settings.minStaff]; m[i] = Math.max(1, m[i] - 1); s.setSettings({ minStaff: m }); }}><Minus size={15} /></button>
    </div>))}</div>;
}

/** 매장 쉬는 요일 고르기 */
export function ClosedDays() {
  const s = useStore(); const closed = s.settings.closedDays ?? [];
  return <div className="grid grid-cols-7 gap-1">{WEEK.map((w, i) => { const on = closed.includes(i); return (
    <button key={w} aria-pressed={on} aria-label={`${w}요일 쉬는 날`} onClick={() => s.setSettings({ closedDays: on ? closed.filter((x) => x !== i) : [...closed, i].sort((a, b) => a - b) })}
      className={cx('flex h-14 flex-col items-center justify-center rounded-2xl text-[13px] font-semibold', on ? 'bg-ink text-bg' : 'bg-bg text-sub')}>
      <span>{w}</span><span className="text-[11px] font-medium opacity-80">{on ? '쉼' : '영업'}</span>
    </button>); })}</div>;
}

/** 근무 시간대 고치기 (빼기 가능) */
export function ShiftTypesEditor() {
  const s = useStore(); const types = s.shiftTypes;
  const set = (i: number, p: Partial<typeof types[number]>) => s.setShiftTypes(types.map((x, j) => j === i ? { ...x, ...p } : x));
  return <div className="space-y-2">{types.map((t, i) => (
    <Card key={t.id} className="p-3">
      <div className="flex items-center gap-2">
        <input className="h-10 min-w-0 flex-1 rounded-xl bg-bg px-3 text-[15px] font-semibold" value={t.name} onChange={(e) => set(i, { name: e.target.value })} aria-label="이름" />
        <button className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-faint" aria-label={`${t.name} 빼기`} onClick={() => s.setShiftTypes(types.filter((_, j) => j !== i))}><X size={18} /></button>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <input type="time" className="h-11 min-w-0 flex-1 rounded-xl bg-bg px-3 text-[15px]" value={t.start} onChange={(e) => set(i, { start: e.target.value })} aria-label="시작" />
        <span className="text-faint">–</span>
        <input type="time" className="h-11 min-w-0 flex-1 rounded-xl bg-bg px-3 text-[15px]" value={t.end} onChange={(e) => set(i, { end: e.target.value })} aria-label="끝" />
      </div>
    </Card>))}
    {types.length === 0 && <p className="px-1 text-[13px] text-sub">시간대가 없어요. 근무표에서 시간을 직접 넣어도 돼요.</p>}
    <Btn kind="soft" size="sm" onClick={() => s.setShiftTypes([...types, { id: 't' + Date.now(), name: '새 근무', start: '12:00', end: '18:00', brk: 30 }])}><Plus size={14} />시간대 추가</Btn>
  </div>;
}

export function Settings() {
  const s = useStore(); const show = useToast((x) => x.show); const st = s.settings;
  const rt = reminderText(st);
  useEffect(() => { const k = location.hash.split('#')[2]; if (k) document.getElementById(k)?.scrollIntoView(); }, []);
  const here = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => { s.setSettings({ lat: p.coords.latitude, lng: p.coords.longitude }); show('지금 위치를 매장 위치로 정했어요'); }, () => show('위치를 받을 수 없어요 · 위치 권한을 확인해 주세요')) : show('이 기기는 위치를 지원하지 않아요');
  const fmt = (base: string) => (m: number) => m < 0 ? `${-m}분 전` : m === 0 ? `${base} 정각` : `${m}분 후`;
  return (
    <Page back title="매장 설정">
      <Title>쉬는 요일</Title>
      <Card className="p-3"><ClosedDays /><p className="mt-2.5 px-1 text-[12.5px] text-sub">쉬는 날은 근무표에서 회색으로 보이고, 인원 부족 표시를 하지 않아요.</p></Card>
      <Title>휴무 요청 마감일</Title>
      <Card className="p-3"><Seg items={[{ v: '0', l: '없음' }, { v: '15', l: '15일' }, { v: '20', l: '20일' }, { v: '25', l: '25일' }]} value={String(st.reqDeadline ?? 0)} onChange={(v) => s.setSettings({ reqDeadline: Number(v) })} />
        <p className="mt-2.5 px-1 text-[12.5px] text-sub">{st.reqDeadline ? `다음 달 휴무는 매월 ${st.reqDeadline}일까지 받아요. 3일 전에 직원에게 알리고, 마감 다음 날 점장님께 알려요. 늦게 온 요청은 "마감 뒤"로 표시돼요.` : '마감일 없이 언제든 받아요.'}</p></Card>
      <Title>근무 시간대</Title>
      <ShiftTypesEditor />
      <p className="mt-2 px-1 text-[12.5px] text-faint">근무표에서 칸을 누를 때 고를 수 있는 시간이에요. 필요 없는 건 ✕로 빼요.</p>
      <div id="alarm"><Title>출퇴근 위치</Title></div>
      <Card className="py-1">
        <Line t="매장에서 눌렀는지 확인" d="버튼을 누르는 순간에만 위치를 봐요"><Toggle label="위치 확인" on={st.locCheck} onChange={(v) => s.setSettings({ locCheck: v })} /></Line>
        {st.locCheck && <>
          <Line t="매장 위치" d={st.address}><Btn kind="soft" size="sm" onClick={here}><MapPin size={14} />지금 위치로</Btn></Line>
          <div className="py-3.5"><b className="mb-2 block text-[15px] font-semibold">매장으로 볼 거리</b><Seg items={[{ v: '50', l: '50m' }, { v: '100', l: '100m' }, { v: '200', l: '200m' }]} value={String(st.radius)} onChange={(v) => s.setSettings({ radius: Number(v) })} /></div>
        </>}
      </Card>
      <Title>깜빡했을 때 알림</Title>
      <Card>
        <b className="block text-[15px]">출근 알림</b><span className="mb-2.5 block text-[13px] text-sub">근무 시작 기준 · {rt.in || '보내지 않음'}</span>
        <Pick opts={[-10, -5, 0, 5, 10]} value={st.remindIn} onChange={(v) => s.setSettings({ remindIn: v })} fmt={fmt('시작')} />
        <b className="mt-5 block text-[15px]">퇴근 알림</b><span className="mb-2.5 block text-[13px] text-sub">근무 끝 기준 · {rt.out || '보내지 않음'}</span>
        <Pick opts={[0, 5, 10, 15]} value={st.remindOut} onChange={(v) => s.setSettings({ remindOut: v })} fmt={fmt('끝')} />
        <div className="mt-5 flex items-center gap-3"><div className="flex-1"><b className="block text-[15px]">점장에게도 알림</b><span className="text-[13px] text-sub">마지막 알림 뒤에도 안 누르면</span></div><Toggle label="점장 알림" on={st.escalate} onChange={(v) => s.setSettings({ escalate: v })} /></div>
      </Card>
      <p className="mt-2 px-1 text-[12.5px] text-faint">아이폰은 앱을 홈 화면에 추가해야 알림이 와요. 직원 첫 로그인 때 안내해요.</p>
      <div id="share"><Title>직원에게 보일 것</Title></div>
      <Card className="py-1">
        <Line t="내 근무시간" d="직원이 이번 달 근무시간을 봐요"><Toggle label="근무시간 공개" on={st.showHours} onChange={(v) => s.setSettings({ showHours: v })} /></Line>
      </Card>
      <Title>그 밖에</Title>
      <Card className="py-1">
        <Line t="AI 오늘의 메뉴 아이디어" d="끄면 AI 비용이 들지 않아요"><Toggle label="AI 아이디어" on={st.aiIdeas} onChange={(v) => s.setSettings({ aiIdeas: v })} /></Line>
      </Card>
      <Title>요일별 최소 인원</Title>
      <Card className="p-3"><MinStaff /></Card>
    </Page>
  );
}

export function JoinBox() {
  const s = useStore(); const show = useToast((x) => x.show);
  const url = `${location.origin}${location.pathname}#/join?c=${s.settings.joinCode}`;
  const [qr, setQr] = useState('');
  useEffect(() => { QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#111312', light: '#ffffff' } }).then(setQr).catch(() => setQr('')); }, [url]);
  const copy = () => navigator.clipboard?.writeText(url).then(() => show('링크를 복사했어요 · 카톡에 붙여 넣으세요'), () => show('복사하지 못했어요'));
  const share = () => { if (navigator.share) navigator.share({ title: `${s.settings.storeName} 직원 가입`, text: `${s.settings.storeName} 직원 앱 가입 링크예요`, url }).catch(() => {}); else copy(); };
  return (
    <>
      <div className="flex flex-col items-center rounded-[28px] bg-surface p-6">
        {qr ? <img src={qr} alt="가입 링크 QR" className="h-48 w-48 rounded-2xl bg-white p-2" /> : <div className="h-48 w-48 rounded-2xl bg-surface2" />}
        <span className="mt-3 text-[13px] text-sub">직원실에 붙여 두거나 카톡으로 보내요</span>
        <code className="mt-2 max-w-full break-all rounded-xl bg-bg px-3 py-2 text-center text-[12px] text-sub">{url}</code>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2"><Btn kind="primary" onClick={share}><Share2 size={16} />카톡으로 보내기</Btn><Btn kind="soft" onClick={copy}><Copy size={16} />링크 복사</Btn></div>
    </>
  );
}
export function JoinLink() {
  const s = useStore(); const show = useToast((x) => x.show);
  return (
    <Page back title="가입 링크" sub="링크로 가입 신청하면 점장 승인 뒤 쓸 수 있어요">
      <JoinBox />
      <Btn kind="ghost" size="lg" className="mt-4" onClick={() => { s.setSettings({ joinCode: 'LYR-' + Math.random().toString(36).slice(2, 6).toUpperCase() }); show('새 링크로 바꿨어요 · 이전 링크는 더 이상 안 돼요'); }}>새 링크로 바꾸기</Btn>
      <p className="px-1 text-center text-[12.5px] text-faint">링크가 외부에 퍼졌다면 바꿔 주세요. 승인 없이는 아무도 들어올 수 없어요.</p>
    </Page>
  );
}

export function Setup() {
  const s = useStore(); const nav = useNavigate(); const show = useToast((x) => x.show);
  const [step, setStep] = useState(0); const [busy, setBusy] = useState(false);
  const steps = ['매장', '근무 시간대', '영업일·인원', '직원 초대', '체크리스트'];
  const next = async () => {
    if (step < steps.length - 1) { setStep(step + 1); return; }
    setBusy(true);
    try { await s.finishSetup(); show('설정을 마쳤어요'); nav('/m'); } catch { /* 안내는 이미 띄움 */ } finally { setBusy(false); }
  };
  return (
    <Page back tabs={false}>
      <div className="flex gap-1.5">{steps.map((t, i) => <i key={t} className={cx('h-1.5 flex-1 rounded-full', i <= step ? 'bg-brand' : 'bg-surface2')} />)}</div>
      <div className="mt-6 text-[13px] font-semibold text-sub">{step + 1}/{steps.length}</div>
      <h1 className="mt-1 text-[27px] font-bold tracking-[-0.03em]">{['매장을 알려 주세요', '근무 시간대를 정해요', '쉬는 날과 필요 인원을 정해요', '직원을 초대해요', '체크리스트는 준비돼 있어요'][step]}</h1>
      <div className="mt-6">
        {step === 0 && <>
          <Field label="매장 이름"><input className={inputCls} value={s.settings.storeName} onChange={(e) => s.setSettings({ storeName: e.target.value })} /></Field>
          <Field label="주소"><input className={inputCls} value={s.settings.address} onChange={(e) => s.setSettings({ address: e.target.value })} /></Field>
          <p className="text-[13px] text-sub">출퇴근 위치 확인에 쓸 매장 위치는 매장 안에서 더보기 › 매장 설정의 "지금 위치로"를 한 번 누르면 정해져요.</p>
        </>}
        {step === 1 && <ShiftTypesEditor />}
        {step === 2 && <><b className="mb-2 block px-1 text-[14px]">쉬는 요일</b><Card className="p-3"><ClosedDays /></Card><b className="mb-2 mt-5 block px-1 text-[14px]">하루 최소 인원</b><Card className="p-3"><MinStaff /></Card></>}
        {step === 3 && <JoinBox />}
        {step === 4 && <div className="space-y-2">{s.tpls.map((t) => <Card key={t.id}><b className="text-[16px]">{t.name}</b><span className="ml-2 text-[13px] text-sub">{t.items.length}개 항목 · 사진 {t.items.filter((x) => x.photo).length}개</span><p className="mt-1 text-[13px] text-sub">{t.items.slice(0, 3).map((x) => x.text).join(' · ')} …</p></Card>)}<p className="px-1 text-[13px] text-sub">견본을 그대로 쓰고, 더보기 › 체크리스트에서 언제든 고칠 수 있어요.</p></div>}
      </div>
      <div className="mt-8 flex gap-2">{step > 0 && <Btn kind="soft" size="lg" className="!w-auto flex-1" onClick={() => setStep(step - 1)}>이전</Btn>}<Btn kind="primary" size="lg" className="!w-auto flex-[2]" disabled={busy} onClick={next}>{step === steps.length - 1 ? '시작하기' : '다음'}</Btn></div>
    </Page>
  );
}
