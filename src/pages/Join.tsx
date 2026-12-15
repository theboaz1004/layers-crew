import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Loader2 } from 'lucide-react';
import { useStore } from '../store';
import { Btn, Field, inputCls, cx } from '../components/ui';
import { LIVE } from '../lib/time';
import { api } from '../lib/api';
import { errText } from '../lib/supa';
import { reload } from '../live';

const fmtPhone = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 11); return d.length > 7 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d; };

export function Join() {
  const [q] = useSearchParams(); const nav = useNavigate();
  const { settings, staff, join } = useStore();
  const first = LIVE && q.get('first') === '1';
  // 실제 모드: 링크의 코드가 맞는지 서버에 묻는다 (매장 이름이 돌아오면 맞는 링크)
  const [store, setStore] = useState<string | null | undefined>(LIVE ? (first ? '레이어스' : undefined) : undefined);
  useEffect(() => { if (LIVE && !first) api.joinInfo(q.get('c') ?? '').then(setStore, () => setStore(null)); }, [q, first]);
  const valid = LIVE ? !!store : q.get('c') === settings.joinCode;
  const storeName = LIVE ? store ?? '' : settings.storeName;
  const [f, setF] = useState({ name: '', phone: '', pw: '', pw2: '', a1: false, a2: false });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const phoneOk = /^01[016789]\d{7,8}$/.test(f.phone.replace(/\D/g, ''));
  const dup = !LIVE && staff.some((s) => s.phone === f.phone && s.status !== 'retired');
  const ok = f.name.trim().length >= 2 && phoneOk && !dup && f.pw.length >= 6 && f.pw === f.pw2 && f.a1 && (first || f.a2);
  const submit = async () => {
    if (!LIVE) { join({ name: f.name.trim(), phone: f.phone, consentLoc: f.a2 }); nav('/join/wait', { replace: true }); return; }
    setBusy(true); setErr('');
    try { await api.signUp({ name: f.name.trim(), phone: f.phone, password: f.pw, code: q.get('c') ?? '', consentLoc: f.a2 }); await reload(); nav('/', { replace: true }); }
    catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  if (LIVE && store === undefined) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="animate-spin text-faint" size={28} /></div>;
  if (!valid) return (
    <div className="mx-auto max-w-[480px] px-6 pt-24 text-center"><h1 className="text-[22px] font-bold">링크가 만료됐어요</h1><p className="mt-2 text-sub">점장님께 새 가입 링크를 받아 주세요.</p></div>
  );
  const Agree = ({ k, t, d }: { k: 'a1' | 'a2'; t: string; d: string }) => (
    <button type="button" onClick={() => setF({ ...f, [k]: !f[k] })} className="flex w-full gap-3 py-3 text-left">
      <span className={cx('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full', f[k] ? 'bg-brand text-brand-ink' : 'bg-surface2 text-transparent')}><Check size={15} strokeWidth={3} /></span>
      <span><b className="block text-[14px]">{t}</b><span className="text-[12.5px] leading-relaxed text-sub">{d}</span></span>
    </button>
  );
  return (
    <div className="mx-auto min-h-screen max-w-[480px] px-6" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 40px)', paddingBottom: 40 }}>
      <div className="text-[13px] font-bold tracking-[.3em] text-sub">LAYERS CREW</div>
      <h1 className="mt-3 text-[28px] font-bold leading-tight tracking-[-0.03em]">{first ? <>관리자 계정을<br />만들어요</> : <>{storeName}에<br />합류해요</>}</h1>
      <p className="mt-2 text-[14px] text-sub">{first ? '처음 한 번만 하는 가입이에요. 관리자는 시스템만 관리하고, 매장 일은 점장님이 해요.' : '가입하면 점장님이 승인한 뒤 바로 쓸 수 있어요.'}</p>
      <form className="mt-8" onSubmit={(e) => { e.preventDefault(); if (!ok || busy) return; void submit(); }}>
        <Field label="이름"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="홍길동" autoComplete="name" /></Field>
        <Field label="휴대폰 번호 (아이디로 써요)" hint={dup ? '이미 가입된 번호예요' : undefined}><input className={inputCls} inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: fmtPhone(e.target.value) })} placeholder="010-0000-0000" autoComplete="tel" /></Field>
        <Field label="비밀번호 (6자 이상)"><input className={inputCls} type="password" value={f.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} autoComplete="new-password" /></Field>
        <Field label="비밀번호 확인" hint={f.pw2 && f.pw !== f.pw2 ? '비밀번호가 서로 달라요' : undefined}><input className={inputCls} type="password" value={f.pw2} onChange={(e) => setF({ ...f, pw2: e.target.value })} autoComplete="new-password" /></Field>
        <div className="mt-2 border-t border-line pt-1">
          {first ? <Agree k="a1" t="개인정보 수집·이용 동의 (필수)" d="시스템 관리자 계정을 만들고 로그인하기 위해 이름·휴대폰 번호를 받습니다." /> : <>
          <Agree k="a1" t="개인정보 수집·이용 동의 (필수)" d="근무 관리와 급여 자료를 위해 이름·휴대폰 번호·근무 기록을 받습니다. 근무 기록은 법에 따라 퇴사 후 3년 보관합니다." />
          <Agree k="a2" t="출퇴근 위치 확인 동의 (필수)" d="출근·퇴근 버튼을 누르는 순간에만 위치를 확인해 매장에서 눌렀는지 기록합니다. 다른 때에는 위치를 받지 않습니다." />
          </>}
        </div>
        {err && <p className="mt-3 text-[13.5px] font-semibold text-bad">{err}</p>}
        <Btn kind="primary" size="lg" type="submit" disabled={!ok || busy} className="mt-5">{busy ? <Loader2 size={20} className="animate-spin" /> : first ? '관리자로 시작하기' : '가입 신청하기'}</Btn>
      </form>
    </div>
  );
}

export function JoinWait() {
  const nav = useNavigate(); const login = useStore((s) => s.login);
  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col px-6" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 96px)', paddingBottom: 40 }}>
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand-text"><Check size={28} strokeWidth={2.6} /></span>
      <h1 className="mt-6 text-[28px] font-bold leading-tight tracking-[-0.03em]">가입 신청을<br />보냈어요</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-sub">점장님이 승인하면 알림을 보내 드려요. 승인 전까지는 이 화면이 보여요.</p>
      <div className="mt-auto space-y-2">
        <Btn kind="primary" size="lg" onClick={() => { login({ role: 'manager', staffId: 's1' }); nav('/m/staff'); }}>체험: 점장 화면에서 승인해 보기</Btn>
        <Btn kind="soft" size="lg" onClick={() => nav('/')}>처음으로</Btn>
      </div>
    </div>
  );
}
