import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, ListChecks, Megaphone, BookOpen, ChefHat, Receipt, Link2, CalendarOff, Bell, Settings2, Sparkles, FileText, RotateCcw, LogOut, Trash2, Camera } from 'lucide-react';
import { Page } from '../../components/Shell';
import { Avatar, Btn, Card, Chip, Field, Seg, Sheet, Title, Toggle, inputCls, cx } from '../../components/ui';
import { useStore, useToast } from '../../store';
import { today } from '../../lib/time';
import { LIVE } from '../../lib/time';
import { useLive, setPreview, reload } from '../../live';
import { Eye, ShieldCheck, BellRing } from 'lucide-react';
import { PushCard } from '../../components/PushCard';
import { api } from '../../lib/api';
import { errText } from '../../lib/supa';

/** 관리자 전용: 시스템 점검 */
function SystemBox() {
  const s = useStore(); const nav = useNavigate(); const show = useToast((x) => x.show);
  const [busy, setBusy] = useState(false);
  const d = today();
  const active = s.staff.filter((x) => x.status === 'active');
  const rows: Array<[string, string]> = [
    ['앱 버전', __BUILD__],
    ['직원', `재직 ${active.length}명 · 승인 대기 ${s.staff.filter((x) => x.status === 'pending').length}명 · 퇴사 ${s.staff.filter((x) => x.status === 'retired').length}명`],
    ['오늘 출퇴근 기록', `${s.att.filter((a) => a.date === d && a.in).length}건 (근무 ${s.shifts.filter((x) => x.date === d).length}명)`],
    ['매장 위치', s.settings.lat ? `정해짐 · ${s.settings.radius}m 안이면 매장` : '아직 안 정함 · 매장에서 "지금 위치로"를 눌러 주세요'],
    ['매장 처음 설정', s.setupDone ? '끝남' : '점장님이 처음 로그인할 때 해요'],
    ['푸시 알림', '1분마다 확인해서 보내요'],
  ];
  const pend = s.staff.filter((x) => x.status === 'pending');
  const mgrs = s.staff.filter((x) => x.status === 'active' && x.role === 'manager');
  return (
    <>
      {mgrs.length === 0 && <Card className="mb-3 bg-brand-soft"><b className="block text-[15px]">점장님을 초대해 주세요</b><p className="mt-1 text-[13.5px] text-sub">가입 링크를 카톡으로 보내고, 가입하면 "점장"으로 승인하세요. 매장 설정과 직원 관리는 점장님이 해요.</p>
        <div className="mt-3 grid grid-cols-2 gap-2"><Btn kind="primary" size="sm" onClick={() => nav('/m/more/join')}>가입 링크</Btn><Btn kind="soft" size="sm" onClick={() => nav('/m/staff')}>승인하기{pend.length ? ` (${pend.length})` : ''}</Btn></div></Card>}
      <Title>시스템 상태 <span className="text-[13px] font-medium text-sub">관리자만 보여요</span></Title>
      <Card className="py-1">{rows.map(([k, v]) => (
        <div key={k} className="flex items-start justify-between gap-3 border-b border-line py-3 last:border-0"><span className="shrink-0 text-[14px] text-sub">{k}</span><span className="text-right text-[14px] font-semibold">{v}</span></div>))}</Card>
      <div className="mt-3"><PushCard who="manager" /></div>
      <Btn kind="soft" size="lg" onClick={() => api.rpc('test_push').then(() => show('1분 안에 시험 알림이 와요'), (e) => show(errText(e)))}><BellRing size={17} />나에게 시험 알림 보내기</Btn>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Btn kind="soft" size="lg" disabled={busy} onClick={async () => { setBusy(true); const t = Date.now(); await reload(); setBusy(false); show(`서버 연결 정상 · ${((Date.now() - t) / 1000).toFixed(1)}초`); }}><ShieldCheck size={17} />서버 점검</Btn>
        <Btn kind="soft" size="lg" onClick={() => { setPreview(true); nav('/', { replace: true }); }}><Eye size={17} />직원 화면 보기</Btn>
      </div>
    </>
  );
}

export function More() {
  const s = useStore(); const nav = useNavigate(); const show = useToast((x) => x.show);
  const isAdmin = useLive((x) => !!x.me?.isAdmin);
  const groups: Array<{ t: string; items: Array<{ to: string; i: typeof ListChecks; l: string; d?: string }> }> = [
    { t: '매장 운영', items: [
      { to: '/m/more/checklists', i: ListChecks, l: '체크리스트', d: '오픈·마감 항목 고치기' },
      { to: '/m/more/notices', i: Megaphone, l: '공지·인수인계', d: '공지 쓰기, 읽음 확인' },
      { to: '/m/manual', i: BookOpen, l: '매뉴얼', d: '레시피·대처법·거래처' },
      { to: '/m/ideas', i: ChefHat, l: '메뉴개발', d: '오늘의 아이디어, 레시피 뉴스' },
    ] },
    { t: '근무 기록', items: [
      { to: '/m/more/records', i: Receipt, l: '출퇴근 기록 내려받기', d: '월별 출퇴근 시간, 노무사용 엑셀' },
    ] },
    { t: '설정', items: [
      { to: '/m/more/join', i: Link2, l: '가입 링크', d: '카톡으로 보내는 링크와 QR' },
      { to: '/m/more/settings', i: CalendarOff, l: '쉬는 요일·근무 시간대', d: '일요일 휴무, 휴무 요청 마감일, 근무 시간대' },
      { to: '/m/more/settings#alarm', i: Bell, l: '출퇴근·알림', d: '위치 확인, 깜빡함 알림 시간' },
      { to: '/m/more/settings#share', i: Settings2, l: '직원에게 보일 것', d: '이번 달 근무시간 공개' },
      ...(LIVE ? [] : [{ to: '/m/setup', i: Sparkles, l: '처음 설정 다시 보기' }, { to: '/o', i: FileText, l: '대표님 요약 미리보기' }]),
    ] },
  ];
  return (
    <Page title={LIVE && isAdmin ? '시스템 관리' : '더보기'}>
      {LIVE && isAdmin && <SystemBox />}
      {LIVE && isAdmin && <Title>매장 화면 (점장 업무)</Title>}
      {groups.map((g) => (
        <div key={g.t}><Title>{g.t}</Title>
          <Card className="py-1">{g.items.map((it) => (
            <Link key={it.l} to={it.to} className="flex items-center gap-3.5 border-b border-line py-3 last:border-0">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-bg"><it.i size={19} /></span>
              <span className="flex-1"><b className="block text-[15px] font-semibold">{it.l}</b>{it.d && <span className="text-[13px] text-sub">{it.d}</span>}</span>
              <ChevronRight size={18} className="text-faint" />
            </Link>))}</Card>
        </div>))}
      {LIVE ? <Btn kind="ghost" size="lg" className="mt-6" onClick={() => { s.login({ role: 'guest', staffId: '' }); nav('/'); }}><LogOut size={17} />로그아웃</Btn> : <><Title>체험판</Title>
      <div className="grid grid-cols-2 gap-2">
        <Btn kind="soft" size="lg" onClick={() => { s.resetDemo(); s.login({ role: 'manager', staffId: 's1' }); show('견본 데이터로 되돌렸어요'); }}><RotateCcw size={17} />처음 상태로</Btn>
        <Btn kind="soft" size="lg" onClick={() => { s.login({ role: 'guest', staffId: '' }); nav('/'); }}><LogOut size={17} />역할 바꾸기</Btn>
      </div></>}
    </Page>
  );
}

export function ChecklistAdmin() {
  const s = useStore(); const show = useToast((x) => x.show);
  const [id, setId] = useState(s.tpls[0].id);
  const tpl = s.tpls.find((x) => x.id === id)!;
  const run = s.runs[`${today()}|${id}`] ?? {};
  const [txt, setTxt] = useState('');
  const name = (sid: string) => s.staff.find((x) => x.id === sid)?.name ?? '';
  return (
    <Page back title="체크리스트" sub="오늘 누가 언제 했는지 보고, 항목을 고쳐요">
      <Seg items={s.tpls.map((t) => ({ v: t.id, l: t.name }))} value={id} onChange={setId} />
      <Card className="mt-4 py-1">{tpl.items.map((it) => { const r = run[it.id]; return (
        <div key={it.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
          <div className="min-w-0 flex-1"><div className="text-[15px]">{it.text}</div><div className="text-[12.5px] text-sub">{r ? `${name(r.by)} ${r.at}${r.photo ? ' · 사진 있음' : ''}` : '아직 안 함'}</div></div>
          <button onClick={() => s.setTpl({ ...tpl, items: tpl.items.map((x) => x.id === it.id ? { ...x, photo: !x.photo } : x) })} className={cx('flex h-9 items-center gap-1 rounded-full px-3 text-[12px] font-semibold', it.photo ? 'bg-brand-soft text-brand-text' : 'bg-surface2 text-faint')} aria-label="사진 필수 바꾸기"><Camera size={14} />{it.photo ? '사진' : '사진 X'}</button>
          <button onClick={() => s.setTpl({ ...tpl, items: tpl.items.filter((x) => x.id !== it.id) })} className="rounded-full p-2 text-faint" aria-label="항목 지우기"><Trash2 size={17} /></button>
        </div>); })}</Card>
      <div className="mt-3 flex gap-2"><input className={inputCls} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="항목 추가 (예: 제빙기 물 채우기)" /><Btn kind="primary" onClick={() => { if (!txt.trim()) return; s.setTpl({ ...tpl, items: [...tpl.items, { id: 'x' + Date.now(), text: txt.trim(), photo: false }] }); setTxt(''); show('추가했어요'); }}>추가</Btn></div>
    </Page>
  );
}

export function Notices() {
  const s = useStore(); const show = useToast((x) => x.show);
  const active = s.staff.filter((x) => x.status === 'active');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: '', body: '', important: true });
  return (
    <Page back title="공지·인수인계" right={<Btn kind="primary" size="sm" onClick={() => setOpen(true)}>공지 쓰기</Btn>}>
      <Title>공지</Title>
      <div className="space-y-2">{s.notices.map((n) => { const unread = active.filter((p) => !n.readBy.includes(p.id)); return (
        <Card key={n.id}>
          <div className="flex items-center gap-2">{n.important && <Chip tone="brand">중요</Chip>}<span className="text-[12px] text-faint">{n.date}</span></div>
          <b className="mt-1.5 block text-[16px]">{n.title}</b><p className="mt-1 text-[14px] text-sub">{n.body}</p>
          {n.important && <div className="mt-3 text-[13px]"><b>{active.filter((p) => n.readBy.includes(p.id)).length}/{active.length}명 확인</b>{unread.length > 0 && <span className="text-sub"> · 안 읽음: {unread.map((p) => p.name).join(', ')}</span>}</div>}
        </Card>); })}</div>
      <Title>인수인계 메모</Title>
      <Card className="py-1">{s.notes.map((n) => { const by = s.staff.find((x) => x.id === n.by)!; return (
        <div key={n.id} className="border-b border-line py-3 last:border-0"><div className="flex items-center gap-2 text-[13px] text-sub"><Avatar name={by.name} color={by.color} size={22} />{by.name} · {n.at.slice(5)}</div><p className="mt-1.5 text-[14.5px] leading-relaxed">{n.text}</p><div className="mt-1 text-[12px] text-faint">{n.readBy.length}명 읽음</div></div>); })}</Card>
      <Sheet open={open} onClose={() => setOpen(false)} title="공지 쓰기">
        <Field label="제목"><input className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="내용"><textarea className={cx(inputCls, 'h-28 py-3')} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
        <div className="mb-4 flex items-center justify-between rounded-2xl bg-surface px-4 py-3"><span><b className="block text-[14px]">중요 공지</b><span className="text-[12.5px] text-sub">직원 홈에 뜨고, 누가 읽었는지 확인해요</span></span><Toggle label="중요 공지" on={f.important} onChange={(v) => setF({ ...f, important: v })} /></div>
        <Btn kind="primary" size="lg" disabled={!f.title.trim()} onClick={() => { s.addNotice({ by: s.who.staffId, title: f.title.trim(), body: f.body.trim(), important: f.important }); setOpen(false); setF({ title: '', body: '', important: true }); show('공지를 올렸어요 · 직원에게 알림을 보냈어요'); }}>올리기</Btn>
      </Sheet>
    </Page>
  );
}
