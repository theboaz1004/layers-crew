import { type ReactNode, useEffect } from 'react';
import { X, ChevronRight } from 'lucide-react';

export const cx = (...a: Array<string | false | null | undefined>) => a.filter(Boolean).join(' ');
type Tone = 'good' | 'warn' | 'bad' | 'muted' | 'brand';
const TONE: Record<Tone, string> = { good: 'bg-good-soft text-good', warn: 'bg-warn-soft text-warn', bad: 'bg-bad-soft text-bad', muted: 'bg-surface2 text-sub', brand: 'bg-brand-soft text-brand-text' };

export function Chip({ tone = 'muted', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex shrink-0 items-center rounded-full px-2 py-[2px] text-[12px] font-semibold leading-[18px]', TONE[tone], className)}>{children}</span>;
}
export function Dot({ tone }: { tone: Tone }) {
  const c = { good: 'bg-good', warn: 'bg-warn', bad: 'bg-bad', muted: 'bg-faint', brand: 'bg-brand' }[tone];
  return <i className={cx('inline-block h-2 w-2 shrink-0 rounded-full', c)} />;
}
export function Btn({ children, onClick, kind = 'soft', size = 'md', className, disabled, type = 'button' }: { children: ReactNode; onClick?: () => void; kind?: 'primary' | 'soft' | 'ghost' | 'danger' | 'line'; size?: 'sm' | 'md' | 'lg'; className?: string; disabled?: boolean; type?: 'button' | 'submit' }) {
  const k = { primary: 'bg-brand text-brand-ink', soft: 'bg-surface2 text-ink', ghost: 'text-brand-text', danger: 'bg-bad-soft text-bad', line: 'border border-line text-ink' }[kind];
  const s = { sm: 'h-9 px-3.5 text-[13px] rounded-full', md: 'h-11 px-4 text-[14px] rounded-2xl', lg: 'h-14 w-full text-[16px] rounded-2xl' }[size];
  return <button type={type} disabled={disabled} onClick={onClick} className={cx('inline-flex items-center justify-center gap-1.5 font-semibold transition active:scale-[.98] disabled:opacity-35', k, s, className)}>{children}</button>;
}
export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return <div onClick={onClick} className={cx('rounded-3xl bg-surface p-5', onClick && 'cursor-pointer active:scale-[.99] transition', className)}>{children}</div>;
}
export function Title({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="mb-2.5 mt-7 flex items-baseline justify-between px-1"><h2 className="text-[17px] font-bold">{children}</h2>{action && <span className="text-[13px] font-semibold text-brand-text">{action}</span>}</div>;
}
export function Row({ left, sub, right, onClick, chevron, className }: { left: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void; chevron?: boolean; className?: string }) {
  return (
    <div onClick={onClick} className={cx('flex min-h-[56px] items-center gap-3 border-b border-line py-3 last:border-b-0', onClick && 'cursor-pointer', className)}>
      <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-medium">{left}</div>{sub && <div className="mt-0.5 truncate text-[13px] text-sub">{sub}</div>}</div>
      {right != null && <div className="num shrink-0 text-right text-[14px]">{right}</div>}
      {chevron && <ChevronRight size={18} className="shrink-0 text-faint" />}
    </div>
  );
}
export function Avatar({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  return <span className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white" style={{ width: size, height: size, background: color, fontSize: size * 0.36 }}>{name.slice(-2)}</span>;
}
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim [animation:fade-in_.15s]" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] bg-bg px-5 pt-3 [animation:sheet-up_.22s_ease-out]" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-surface2" />
        {title && <div className="mb-4 flex items-center justify-between"><b className="text-[19px] font-bold">{title}</b><button aria-label="닫기" onClick={onClose} className="-mr-1 rounded-full p-1.5 text-sub"><X size={20} /></button></div>}
        {children}
      </div>
    </div>
  );
}
export const inputCls = 'h-12 w-full rounded-2xl bg-surface px-4 text-[15px] outline-none placeholder:text-faint focus:ring-2 focus:ring-brand';
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="mb-3.5 block"><span className="mb-1.5 block text-[13px] font-semibold text-sub">{label}</span>{children}{hint && <span className="mt-1.5 block text-[12px] text-faint">{hint}</span>}</label>;
}
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cx('relative h-7 w-12 shrink-0 rounded-full transition', on ? 'bg-brand' : 'bg-surface2')}><i className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', on ? 'left-6' : 'left-1')} /></button>;
}
export function Seg<T extends string>({ items, value, onChange }: { items: Array<{ v: T; l: string }>; value: T; onChange: (v: T) => void }) {
  return <div className="flex gap-1 rounded-2xl bg-surface p-1">{items.map((i) => <button key={i.v} onClick={() => onChange(i.v)} className={cx('h-9 flex-1 rounded-xl text-[13px] font-semibold transition', value === i.v ? 'bg-bg text-ink shadow-[0_1px_3px_rgba(0,0,0,.08)]' : 'text-sub')}>{i.l}</button>)}</div>;
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-3xl bg-surface px-5 py-8 text-center text-[14px] text-sub">{children}</div>;
}
export function Demo({ children }: { children: ReactNode }) {
  return <div className="mt-3 rounded-2xl border border-dashed border-line px-4 py-3 text-[12.5px] leading-relaxed text-sub">{children}</div>;
}
