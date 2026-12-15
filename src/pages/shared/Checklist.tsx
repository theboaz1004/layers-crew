import { useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Check, Camera } from 'lucide-react';
import { Page } from '../../components/Shell';
import { cx } from '../../components/ui';
import { useStore, useToast } from '../../store';
import { today } from '../../lib/time';

export default function Checklist() {
  const { id = 'open' } = useParams();
  const s = useStore(); const show = useToast((x) => x.show);
  const tpl = s.tpls.find((x) => x.id === id) ?? s.tpls[0];
  const run = s.runs[`${today()}|${tpl.id}`] ?? {};
  const file = useRef<HTMLInputElement>(null); const pending = useRef<string>('');
  const done = Object.keys(run).length, all = tpl.items.length;
  const name = (sid: string) => s.staff.find((x) => x.id === sid)?.name ?? '';
  const tap = (itemId: string, photo: boolean) => {
    if (run[itemId] || !photo) { s.checkItem(tpl.id, itemId, s.who.staffId); return; }
    pending.current = itemId; file.current?.click();
  };
  return (
    <Page back title={`${tpl.name} 체크리스트`} sub={`${tpl.when} · ${done}/${all} 완료`}>
      <div className="mb-5 h-2 overflow-hidden rounded-full bg-surface"><i className="block h-full rounded-full bg-brand transition-all" style={{ width: `${(done / all) * 100}%` }} /></div>
      <div className="space-y-2">
        {tpl.items.map((it) => { const r = run[it.id]; return (
          <button key={it.id} onClick={() => tap(it.id, it.photo)} className={cx('flex w-full items-center gap-4 rounded-3xl px-5 py-4 text-left transition active:scale-[.99]', r ? 'bg-brand-soft' : 'bg-surface')}>
            <span className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', r ? 'bg-brand text-brand-ink' : 'border-2 border-line text-transparent')}><Check size={18} strokeWidth={3} /></span>
            <span className="min-w-0 flex-1">
              <span className={cx('block text-[15px] font-medium', r && 'text-sub line-through decoration-1')}>{it.text}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-sub">
                {it.photo && <><Camera size={13} />{r?.photo ? '사진 남김' : '사진 필요'}</>}
                {r && <span>{it.photo ? ' · ' : ''}{name(r.by)} {r.at}</span>}
              </span>
            </span>
          </button>); })}
      </div>
      {done === all && <p className="mt-6 text-center text-[15px] font-semibold text-brand-text">모두 끝났어요. 수고했어요</p>}
      <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { if (e.target.files?.length) { s.checkItem(tpl.id, pending.current, s.who.staffId, true); show('사진과 함께 완료했어요'); } e.target.value = ''; }} />
    </Page>
  );
}
