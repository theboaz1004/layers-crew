import { useState } from 'react';
import { Heart, Sparkles, ExternalLink } from 'lucide-react';
import { Page } from '../../components/Shell';
import { Avatar, Btn, Card, Chip, Field, Seg, Sheet, Title, inputCls, cx } from '../../components/ui';
import { useStore, useToast } from '../../store';
import { NEWS as DEMO_NEWS, SEASONAL, AI_IDEA as DEMO_AI } from '../../data/seed';
import { useLive } from '../../live';
import { now, LIVE } from '../../lib/time';

export default function Ideas() {
  const s = useStore(); const show = useToast((x) => x.show);
  const live = useLive((x) => x.live);
  const NEWS: Array<{ id: string; source: string; date: string; title: string; summary: string; url?: string }> = LIVE ? live.news : DEMO_NEWS;
  const AI_IDEA = LIVE ? live.aiIdea : DEMO_AI;
  const meId = s.who.staffId, isMgr = s.who.role === 'manager';
  const [tab, setTab] = useState<'all' | 'crew' | 'news'>('all');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<{ kind: '메뉴' | '운영'; title: string; body: string }>({ kind: '메뉴', title: '', body: '' });
  const mon = now().getMonth() + 1;
  const season = SEASONAL[mon] ?? SEASONAL[12];
  const ideas = [...s.ideas].sort((a, b) => b.likes.length - a.likes.length);
  const Crew = () => (
    <div className="space-y-2.5">{ideas.map((i) => { const by = s.staff.find((x) => x.id === i.by); const liked = i.likes.includes(meId); return (
      <Card key={i.id}>
        <div className="flex items-center gap-2 text-[13px] text-sub">{by && <Avatar name={by.name} color={by.color} size={22} />}<span>{by?.name}</span><Chip>{i.kind}</Chip>{i.adopted && <Chip tone="good">채택</Chip>}</div>
        <b className="mt-2 block text-[16px]">{i.title}</b>
        <p className="mt-1 text-[14px] leading-relaxed text-sub">{i.body}</p>
        <div className="mt-3 flex items-center gap-2">
          <button onClick={() => s.likeIdea(i.id, meId)} className={cx('flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold', liked ? 'bg-bad-soft text-bad' : 'bg-surface2 text-sub')}><Heart size={15} fill={liked ? 'currentColor' : 'none'} />{i.likes.length}</button>
          {isMgr && !i.adopted && <Btn kind="soft" size="sm" onClick={() => { s.adoptIdea(i.id); show(i.kind === '메뉴' ? '채택했어요 · 레시피 카드가 만들어졌어요' : '채택했어요'); }}>채택하기</Btn>}
        </div>
      </Card>); })}</div>
  );
  const News = () => (
    <div className="space-y-2.5">{NEWS.length === 0 && <Card><p className="text-[14px] text-sub">아직 모인 기사가 없어요. 기사 모으기는 다음 단계에서 켜요.</p></Card>}{NEWS.map((n) => (
      <Card key={n.id}><div className="text-[12px] text-faint">{n.source} · {n.date.slice(5).replace('-', '.')}</div><b className="mt-1 block text-[16px] leading-snug">{n.title}</b><p className="mt-1 text-[14px] leading-relaxed text-sub">{n.summary}</p>
        {n.url ? <a href={n.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-brand-text"><ExternalLink size={14} />원문 보기</a> : <span className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-faint"><ExternalLink size={14} />원문 보기 (실제 운영에서 연결)</span>}</Card>))}</div>
  );
  return (
    <Page title="메뉴개발" sub="오늘의 아이디어, 우리 아이디어, 레시피 뉴스" right={<Btn kind="soft" size="sm" onClick={() => setOpen(true)}>아이디어 올리기</Btn>}>
      <Seg items={[{ v: 'all', l: '오늘의 아이디어' }, { v: 'crew', l: '우리 아이디어' }, { v: 'news', l: '레시피 뉴스' }]} value={tab} onChange={setTab} />
      {tab === 'all' && <>
        {s.settings.aiIdeas && AI_IDEA && (
          <div className="mt-4 rounded-[28px] bg-brand p-6 text-brand-ink">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold opacity-80"><Sparkles size={15} />오늘의 메뉴 아이디어{LIVE ? '' : ' · AI 견본'}</div>
            <b className="mt-2 block text-[22px] leading-snug tracking-[-0.02em]">{AI_IDEA.title}</b>
            <p className="mt-2 text-[14px] leading-relaxed opacity-85">{AI_IDEA.body}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">{AI_IDEA.uses.map((u) => <span key={u} className="rounded-full bg-white/15 px-2.5 py-1 text-[12px] font-semibold">{u}</span>)}</div>
          </div>
        )}
        <Title>{mon}월 제철 재료</Title>
        <div className="scroll-x -mx-5 flex gap-2 px-5">{season.map((x) => (
          <div key={x.name} className="w-[150px] shrink-0 rounded-3xl bg-surface p-4"><b className="block text-[16px]">{x.name}</b><span className="mt-1 block text-[13px] leading-snug text-sub">{x.idea}</span></div>))}</div>
        <Title action={<button onClick={() => setTab('crew')}>전체</button>}>우리 아이디어</Title>
        <Crew />
        <Title action={<button onClick={() => setTab('news')}>전체</button>}>레시피 뉴스</Title>
        <News />
      </>}
      {tab === 'crew' && <div className="mt-4"><Crew /></div>}
      {tab === 'news' && <div className="mt-4"><News />{!LIVE && <p className="mt-3 px-1 text-[12px] text-faint">체험판 기사는 견본입니다. 실제 운영에서는 레시피·메뉴 관련 새 글의 제목·요약·링크를 매일 모아 보여 줘요.</p>}</div>}
      <Sheet open={open} onClose={() => setOpen(false)} title="아이디어 올리기">
        <div className="mb-4"><Seg items={[{ v: '메뉴', l: '메뉴' }, { v: '운영', l: '운영·서비스' }]} value={f.kind} onChange={(v) => setF({ ...f, kind: v })} /></div>
        <Field label="제목"><input className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="예: 유자 크림 라테" /></Field>
        <Field label="내용"><textarea className={cx(inputCls, 'h-28 py-3')} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
        <Btn kind="primary" size="lg" disabled={!f.title.trim()} onClick={() => { s.addIdea({ by: meId, kind: f.kind, title: f.title.trim(), body: f.body.trim() }); setOpen(false); setF({ kind: '메뉴', title: '', body: '' }); setTab('crew'); show('아이디어를 올렸어요'); }}>올리기</Btn>
      </Sheet>
    </Page>
  );
}
