import { type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { House, CalendarDays, BookOpen, ChefHat, Users, LayoutGrid, ChevronLeft } from 'lucide-react';
import { useStore, useToast } from '../store';
import { cx } from './ui';

const TABS = {
  staff: [{ to: '/s', l: '홈', i: House, end: true }, { to: '/s/schedule', l: '일정', i: CalendarDays }, { to: '/s/manual', l: '매뉴얼', i: BookOpen }, { to: '/s/ideas', l: '메뉴개발', i: ChefHat }],
  manager: [{ to: '/m', l: '홈', i: House, end: true }, { to: '/m/schedule', l: '일정', i: CalendarDays }, { to: '/m/staff', l: '직원', i: Users }, { to: '/m/more', l: '더보기', i: LayoutGrid }],
};

export function Page({ title, sub, right, back, children, wide, tabs = true }: { title?: ReactNode; sub?: ReactNode; right?: ReactNode; back?: boolean; children: ReactNode; wide?: boolean; tabs?: boolean }) {
  const role = useStore((s) => s.who.role);
  const nav = useNavigate();
  const toast = useToast((s) => s.msg);
  const tabList = role === 'staff' ? TABS.staff : role === 'manager' ? TABS.manager : null;
  return (
    <div className="min-h-screen bg-bg">
      <div className={cx('mx-auto px-5', wide ? 'max-w-[1040px]' : 'max-w-[480px]')} style={{ paddingTop: 'calc(env(safe-area-inset-top) + 12px)', paddingBottom: tabs && tabList ? 'calc(env(safe-area-inset-bottom) + 96px)' : 'calc(env(safe-area-inset-bottom) + 32px)' }}>
        {(title || back || right) && (
          <header className="mb-4">
            <div className="flex h-11 items-center justify-between">
              {back ? <button onClick={() => nav(-1)} className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-ink" aria-label="뒤로"><ChevronLeft size={26} /></button> : <span />}
              <div className="flex items-center gap-2">{right}</div>
            </div>
            {title && <h1 className="mt-1 text-[27px] font-bold leading-tight tracking-[-0.03em]">{title}</h1>}
            {sub && <p className="mt-1 text-[14px] text-sub">{sub}</p>}
          </header>
        )}
        {children}
      </div>
      {tabs && tabList && (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-tab backdrop-blur-xl" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="mx-auto flex h-16 max-w-[480px]">
            {tabList.map((t) => (
              <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => cx('flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold', isActive ? 'text-ink' : 'text-faint')}>
                {({ isActive }) => <><t.i size={23} strokeWidth={isActive ? 2.3 : 1.8} />{t.l}</>}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
      {toast && <div className="fixed left-1/2 z-[60] -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-[14px] font-semibold text-bg shadow-lg [animation:fade-in_.15s]" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 84px)' }}>{toast}</div>}
    </div>
  );
}
