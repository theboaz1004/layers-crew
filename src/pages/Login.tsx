import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Check, Loader2 } from 'lucide-react';
import { Btn, Field, inputCls } from '../components/ui';
import { useStore } from '../store';
import { useLive, logout, reload } from '../live';
import { api } from '../lib/api';
import { errText } from '../lib/supa';

export const fmtPhone = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 11); return d.length > 7 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d; };
const Wrap = ({ children, top = 56 }: { children: React.ReactNode; top?: number }) => (
  <div className="mx-auto flex min-h-screen max-w-[480px] flex-col px-6" style={{ paddingTop: `calc(env(safe-area-inset-top) + ${top}px)`, paddingBottom: 40 }}>{children}</div>
);

/** 실제 모드의 첫 화면: 로그인 상태에 따라 알맞은 곳으로 보낸다 */
export function LiveRoot() {
  const { ready, me } = useLive(); const setupDone = useStore((s) => s.setupDone); const who = useStore((s) => s.who.role);
  if (!ready) return <Wrap top={200}><Loader2 className="mx-auto animate-spin text-faint" size={28} /></Wrap>;
  if (!me) return <Login />;
  if (me.status === 'pending') return <Waiting />;
  if (me.status === 'retired') return <Retired />;
  if (me.mustChangePw) return <ChangePw />;
  if (who === 'guest') return <Wrap top={200}><Loader2 className="mx-auto animate-spin text-faint" size={28} /></Wrap>;
  // 지금 보고 있는 화면 종류(점장/직원)를 따른다. 관리자가 직원 화면을 미리 볼 때도 여기서 엇갈리지 않게.
  const mgr = who === 'manager';
  if (mgr && me.isAdmin) return <Navigate to="/m/more" replace />; // 관리자는 시스템 관리 화면으로
  if (mgr && !setupDone) return <Navigate to="/m/setup" replace />; // 매장 처음 설정은 점장이 첫 로그인 때
  return <Navigate to={mgr ? '/m' : '/s'} replace />;
}

function Login() {
  const [f, setF] = useState({ phone: '', pw: '' }); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const ok = f.phone.replace(/\D/g, '').length >= 10 && f.pw.length >= 6;
  return (
    <Wrap>
      <div className="text-[13px] font-bold tracking-[.3em] text-sub">LAYERS CREW</div>
      <h1 className="mt-3 text-[30px] font-bold leading-[1.2] tracking-[-0.035em]">레이어스<br />직원 앱</h1>
      <form className="mt-10" onSubmit={async (e) => {
        e.preventDefault(); if (!ok || busy) return; setBusy(true); setErr('');
        try { await api.signIn(f.phone, f.pw); await reload(); } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
      }}>
        <Field label="휴대폰 번호"><input className={inputCls} inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: fmtPhone(e.target.value) })} placeholder="010-0000-0000" autoComplete="username" /></Field>
        <Field label="비밀번호" hint={err || undefined}><input className={inputCls} type="password" value={f.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} autoComplete="current-password" /></Field>
        <Btn kind="primary" size="lg" type="submit" disabled={!ok || busy} className="mt-3">{busy ? <Loader2 size={20} className="animate-spin" /> : '로그인'}</Btn>
      </form>
      <p className="mt-6 text-center text-[13px] leading-relaxed text-sub">처음이라면 점장님께 받은 가입 링크로 가입해 주세요.<br />비밀번호를 잊었으면 점장님께 초기화를 부탁하세요.</p>
    </Wrap>
  );
}

function Waiting() {
  const me = useLive((s) => s.me);
  useEffect(() => { const t = setInterval(reload, 20_000); return () => clearInterval(t); }, []);
  return (
    <Wrap top={96}>
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand-text"><Check size={28} strokeWidth={2.6} /></span>
      <h1 className="mt-6 text-[28px] font-bold leading-tight tracking-[-0.03em]">{me?.name}님,<br />가입 신청을 보냈어요</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-sub">점장님이 승인하면 바로 쓸 수 있어요. 승인 전까지는 이 화면이 보여요.</p>
      <div className="mt-auto space-y-2">
        <Btn kind="primary" size="lg" onClick={() => reload()}>승인됐는지 확인</Btn>
        <Btn kind="ghost" size="lg" onClick={() => logout()}>로그아웃</Btn>
      </div>
    </Wrap>
  );
}

function Retired() {
  return (
    <Wrap top={96}>
      <h1 className="text-[26px] font-bold tracking-[-0.03em]">더 이상 쓸 수 없는 계정이에요</h1>
      <p className="mt-3 text-[15px] text-sub">퇴사 처리된 계정입니다. 문의는 점장님께 해 주세요.</p>
      <Btn kind="ghost" size="lg" className="mt-auto" onClick={() => logout()}>로그아웃</Btn>
    </Wrap>
  );
}

function ChangePw() {
  const [f, setF] = useState({ pw: '', pw2: '' }); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const ok = f.pw.length >= 6 && f.pw === f.pw2;
  return (
    <Wrap>
      <h1 className="text-[28px] font-bold leading-tight tracking-[-0.03em]">새 비밀번호를<br />정해 주세요</h1>
      <p className="mt-2 text-[14px] text-sub">점장님이 알려 준 임시 번호는 이번 한 번만 쓸 수 있어요.</p>
      <form className="mt-8" onSubmit={async (e) => {
        e.preventDefault(); if (!ok || busy) return; setBusy(true); setErr('');
        try { await api.changePassword(f.pw); await reload(); } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
      }}>
        <Field label="새 비밀번호 (6자 이상)"><input className={inputCls} type="password" value={f.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} autoComplete="new-password" /></Field>
        <Field label="한 번 더" hint={err || (f.pw2 && f.pw !== f.pw2 ? '비밀번호가 서로 달라요' : undefined)}><input className={inputCls} type="password" value={f.pw2} onChange={(e) => setF({ ...f, pw2: e.target.value })} autoComplete="new-password" /></Field>
        <Btn kind="primary" size="lg" type="submit" disabled={!ok || busy} className="mt-3">{busy ? <Loader2 size={20} className="animate-spin" /> : '저장하고 시작하기'}</Btn>
      </form>
    </Wrap>
  );
}

