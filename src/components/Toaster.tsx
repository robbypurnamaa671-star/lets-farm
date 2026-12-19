import { useEffect, useState } from 'react';
import { CheckCircle2, Info, PartyPopper, TriangleAlert } from 'lucide-react';
import { onToast, type Toast } from '../lib/events';
import { cx } from './ui';

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(
    () =>
      onToast((t) => {
        setItems((prev) => [...prev.slice(-1), t]);
        setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== t.id)), t.kind === 'celebrate' ? 3400 : 2400);
      }),
    [],
  );
  if (!items.length) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 z-[70] flex flex-col items-center gap-1.5 px-4" style={{ top: 'calc(var(--safe-top) + 12px)' }} aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          className={cx(
            'animate-toast pointer-events-auto flex w-full max-w-md items-center gap-2.5 rounded-xl px-3.5 py-2.5 shadow-float',
            t.kind === 'error' ? 'bg-danger text-white' : t.kind === 'celebrate' ? 'bg-forest text-white' : 'bg-ink text-bg',
          )}
          onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
        >
          <span className="shrink-0">
            {t.kind === 'error' ? <TriangleAlert className="size-[18px]" /> : t.kind === 'celebrate' ? <PartyPopper className="size-[18px] text-[#ffd166]" /> : t.kind === 'info' ? <Info className="size-[18px]" /> : <CheckCircle2 className="size-[18px] text-fresh" />}
          </span>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-bold">{t.title}</div>
            {t.message && <div className="line-clamp-1 text-xs opacity-85">{t.message}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}
