import { NavLink } from 'react-router-dom';
import { BookOpen, Compass, House, Sprout, UserRound } from 'lucide-react';
import { cx } from './ui';

export const TABS = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/explore', label: 'Explore', icon: Compass, end: false },
  { to: '/farm', label: 'My Farm', icon: Sprout, end: false },
  { to: '/learn', label: 'Learn', icon: BookOpen, end: false },
  { to: '/profile', label: 'Profile', icon: UserRound, end: false },
];

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md" style={{ paddingBottom: 'var(--safe-bottom)' }} aria-label="Main">
      <div className="mx-auto flex h-[var(--nav-h)] max-w-lg items-stretch">
        {TABS.map(({ to, label, icon: Ic, end }) => (
          <NavLink key={to} to={to} end={end} replace className="flex flex-1 flex-col items-center justify-center gap-0.5">
            {({ isActive }) => (
              <>
                <span className={cx('flex h-8 w-14 items-center justify-center rounded-full transition-colors', isActive ? 'bg-primary-soft text-primary' : 'text-ink-3')}>
                  <Ic className="size-[22px]" strokeWidth={isActive ? 2.4 : 2} />
                </span>
                <span className={cx('text-[11px] font-semibold', isActive ? 'text-primary' : 'text-ink-3')}>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
