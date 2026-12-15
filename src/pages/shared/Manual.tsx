import { useState } from 'react';
import { Search, Phone } from 'lucide-react';
import { Page } from '../../components/Shell';
import { Btn, Card, Field, Seg, Sheet, inputCls, cx, Chip } from '../../components/ui';
import { useStore, useToast } from '../../store';
import type { Recipe } from '../../data/seed';
import { LIVE } from '../../lib/time';

export default function Manual() {
  const s = useStore(); const show = useToast((x) => x.show);
  const isMgr = s.who.role === 'manager';
  const [tab, setTab] = useState<'recipe' | 'guide' | 'vendor' | 'discount'>(() => (location.hash.endsWith('?tab=discount') ? 'discount' : 'recipe'));
  const [q, setQ] = useState(''); const [cat, setCat] = useState('전체');
  const [open, setOpen] = useState<Recipe | null>(null);
  const [add, setAdd] = useState(false);
  const [f, setF] = useState({ name: '', category: '음료', yield: '1잔', ing: '', steps: '', tip: '' });
  const cats = ['전체', ...Array.from(new Set(s.recipes.map((r) => r.category)))];
  const list = s.recipes.filter((r) => (cat === '전체' || r.category === cat) && (!q || r.name.includes(q)));
  return (
    <Page title="매뉴얼" right={isMgr && tab === 'recipe' ? <Btn kind="soft" size="sm" onClick={() => setAdd(true)}>레시피 추가</Btn> : undefined}>
      <Seg items={[{ v: 'recipe', l: '레시피' }, { v: 'discount', l: '할인·결제' }, { v: 'guide', l: '이럴 땐' }, { v: 'vendor', l: '거래처' }]} value={tab} onChange={setTab} />
      {tab === 'recipe' && (
        <>
          <div className="relative mt-4"><Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-faint" /><input className={cx(inputCls, 'pl-11')} placeholder="메뉴 이름 찾기" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="scroll-x -mx-5 mt-3 flex gap-1.5 px-5">{cats.map((c) => <button key={c} onClick={() => setCat(c)} className={cx('h-9 shrink-0 rounded-full px-4 text-[13px] font-semibold', cat === c ? 'bg-ink text-bg' : 'bg-surface text-sub')}>{c}</button>)}</div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {list.map((r) => (
              <button key={r.id} onClick={() => setOpen(r)} className="overflow-hidden rounded-3xl bg-surface text-left active:scale-[.99]">
                <div className="flex aspect-[4/3] items-end p-3" style={{ background: `linear-gradient(160deg, ${r.tone}55, ${r.tone}cc)` }}><span className="rounded-full bg-bg/85 px-2 py-0.5 text-[11px] font-semibold text-ink">{r.category}</span></div>
                <div className="p-3.5"><b className="block text-[15px] leading-snug">{r.name}</b><span className="text-[12px] text-sub">{r.yield}</span></div>
              </button>))}
          </div>
          {!LIVE && <p className="mt-3 px-1 text-[12px] text-faint">체험판은 사진 대신 색으로 표시해요. 실제 운영에서는 완성 사진을 올려요.</p>}
        </>
      )}
      {tab === 'discount' && <Discounts />}
      {tab === 'guide' && <div className="mt-4 space-y-2.5">{s.guides.map((g) => (
        <Card key={g.id}><b className="text-[16px]">{g.title}</b><ol className="mt-2 space-y-1.5">{g.steps.map((t, i) => <li key={i} className="flex gap-2.5 text-[14px] leading-relaxed"><span className="num mt-[1px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface2 text-[11px] font-bold">{i + 1}</span>{t}</li>)}</ol></Card>))}</div>}
      {tab === 'vendor' && <div className="mt-4 space-y-2.5">{s.vendors.map((v) => (
        <Card key={v.id} className="flex items-center gap-3"><div className="flex-1"><b className="text-[16px]">{v.name}</b><div className="text-[13px] text-sub">{v.items} · 납품 {v.orderDays}</div></div><a href={`tel:${v.phone}`} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface2" aria-label={`${v.name} 전화`}><Phone size={18} /></a></Card>))}</div>}

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.name}>
        {open && <>
          <div className="mb-4 flex gap-1.5"><Chip tone="brand">{open.category}</Chip><Chip>{open.yield}</Chip></div>
          {open.ingredients.length > 0 && <Card className="py-2">{open.ingredients.map(([n, a]) => <div key={n} className="flex justify-between border-b border-line py-2.5 text-[15px] last:border-0"><span>{n}</span><b className="num">{a}</b></div>)}</Card>}
          <b className="mb-2 mt-5 block text-[15px]">만드는 순서</b>
          <ol className="space-y-2.5">{open.steps.map((t, i) => <li key={i} className="flex gap-3 text-[15px] leading-relaxed"><span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-[12px] font-bold text-brand-ink">{i + 1}</span>{t}</li>)}</ol>
          {open.tip && <div className="mt-5 rounded-2xl bg-warn-soft px-4 py-3 text-[14px] leading-relaxed text-warn">{open.tip}</div>}
        </>}
      </Sheet>
      <Sheet open={add} onClose={() => setAdd(false)} title="레시피 추가">
        <Field label="메뉴 이름"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-2"><Field label="분류"><input className={inputCls} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></Field><Field label="분량"><input className={inputCls} value={f.yield} onChange={(e) => setF({ ...f, yield: e.target.value })} /></Field></div>
        <Field label="재료 (한 줄에 하나, '재료 - 양')"><textarea className={cx(inputCls, 'h-24 py-3')} value={f.ing} onChange={(e) => setF({ ...f, ing: e.target.value })} placeholder={'우유 - 180ml\n딸기청 - 60g'} /></Field>
        <Field label="순서 (한 줄에 하나)"><textarea className={cx(inputCls, 'h-24 py-3')} value={f.steps} onChange={(e) => setF({ ...f, steps: e.target.value })} /></Field>
        <Field label="주의할 점 (선택)"><input className={inputCls} value={f.tip} onChange={(e) => setF({ ...f, tip: e.target.value })} /></Field>
        <Btn kind="primary" size="lg" disabled={!f.name.trim() || !f.steps.trim()} onClick={() => {
          s.addRecipe({ name: f.name.trim(), category: f.category.trim() || '기타', yield: f.yield, tone: '#b9a27c', tip: f.tip.trim() || undefined,
            ingredients: f.ing.split('\n').map((l) => l.split(/\s*-\s*/)).filter((p) => p[0]?.trim()).map((p) => [p[0].trim(), (p[1] ?? '').trim()] as [string, string]),
            steps: f.steps.split('\n').map((l) => l.trim()).filter(Boolean) });
          setAdd(false); setF({ name: '', category: '음료', yield: '1잔', ing: '', steps: '', tip: '' }); show('레시피를 추가했어요'); }}>저장</Btn>
      </Sheet>
    </Page>
  );
}

/** 할인·결제 규정: 구분별 카드, 검색 (예: "영수증", "교회", 매장 이름) */
function Discounts() {
  const s = useStore(); const [q, setQ] = useState('');
  const hit = (d: typeof s.discounts[number]) => !q.trim() || [d.grp, d.target, d.places, d.benefit, d.cond].some((t) => t.includes(q.trim()));
  const list = s.discounts.filter(hit);
  const groups = [...new Set(list.map((d) => d.grp))];
  const lines = (t: string) => t.split('\n').filter(Boolean);
  return (
    <div className="mt-4">
      <div className="relative"><Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-faint" /><input className={cx(inputCls, 'pl-11')} placeholder="대상·매장 이름 찾기 (예: 영수증, 국밥)" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {s.discounts.length === 0 && <p className="mt-4 px-1 text-[14px] text-sub">아직 등록된 할인 규정이 없어요.</p>}
      {s.discounts.length > 0 && list.length === 0 && <p className="mt-4 px-1 text-[14px] text-sub">"{q}"에 해당하는 할인이 없어요. 할인 대상이 아니면 정상가로 받아요.</p>}
      {groups.map((g) => (
        <div key={g}>
          <h3 className="mb-2 mt-5 px-1 text-[14px] font-semibold text-sub">{g}</h3>
          <div className="space-y-2.5">{list.filter((d) => d.grp === g).map((d) => (
            <Card key={d.id}>
              <b className="text-[16px]">{d.target}</b>
              {d.places && <div className="mt-1.5 space-y-0.5">{lines(d.places).map((t, i) => <div key={i} className="text-[13px] leading-relaxed text-sub">{t}</div>)}</div>}
              <div className="mt-2.5 rounded-2xl bg-brand-soft px-3.5 py-2.5">{lines(d.benefit).map((t, i) => <div key={i} className="text-[14px] font-semibold leading-relaxed text-brand-text">{t}</div>)}</div>
              {d.cond && <div className="mt-2 space-y-1">{lines(d.cond).map((t, i) => <div key={i} className="flex gap-2 text-[13.5px] leading-relaxed"><span className="text-faint">✓</span><span>{t}</span></div>)}</div>}
            </Card>))}</div>
        </div>))}
      {s.discounts.length > 0 && <p className="mt-4 px-1 text-[12.5px] text-faint">할인은 정해진 대상과 조건에만 적용해요. 애매하면 점장님께 먼저 물어봐 주세요.</p>}
    </div>
  );
}
