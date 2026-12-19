import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { IconButton, cx } from './ui';

export function goBack(navigate: ReturnType<typeof useNavigate>, fallback = '/') {
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
  if (idx > 0) navigate(-1);
  else navigate(fallback, { replace: true });
}

/** Sticky top bar for detail screens, with a back button. */
export function PageHeader({ title, subtitle, actions, back = true, fallback = '/', transparent }: { title?: string; subtitle?: string; actions?: ReactNode; back?: boolean; fallback?: string; transparent?: boolean }) {
  const navigate = useNavigate();
  return (
    <header className={cx('safe-top sticky top-0 z-30', transparent ? 'bg-transparent' : 'bg-bg/90 backdrop-blur-md')}>
      <div className="flex h-14 items-center gap-1 px-2">
        {back && (
          <IconButton label="Back" onClick={() => goBack(navigate, fallback)} className={transparent ? 'bg-surface/80 shadow-card backdrop-blur' : ''}>
            <ChevronLeft className="size-6" />
          </IconButton>
        )}
        <div className={cx('min-w-0 flex-1', !back && 'pl-3')}>
          {title && <h1 className="truncate text-[17px] leading-tight font-bold tracking-tight text-ink">{title}</h1>}
          {subtitle && <p className="truncate text-xs text-ink-3">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
    </header>
  );
}

/** Large title header for the main tabs. */
export function TabHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="safe-top px-5 pt-4 pb-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-extrabold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-0.5 text-sm text-ink-3">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1 pt-1">{actions}</div>}
      </div>
    </header>
  );
}
