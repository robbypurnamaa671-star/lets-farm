import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Loader2 } from 'lucide-react';

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ');
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-white shadow-card active:brightness-95 dark:text-night',
  secondary: 'bg-surface text-ink border border-line active:bg-surface-3',
  soft: 'bg-primary-soft text-on-primary-soft active:brightness-95',
  ghost: 'bg-transparent text-primary active:bg-primary-soft',
  danger: 'bg-danger text-white active:brightness-95 dark:text-night',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
  loading?: boolean;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon, loading, block, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  const sizes = { sm: 'h-9 px-3 text-sm gap-1.5 rounded-xl', md: 'h-11 px-4 text-[15px] gap-2 rounded-2xl', lg: 'h-13 px-5 text-base gap-2 rounded-2xl' };
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cx(
        'press inline-flex items-center justify-center font-semibold select-none disabled:opacity-50 disabled:pointer-events-none',
        sizes[size],
        VARIANTS[variant],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
});

export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx('press inline-flex size-10 items-center justify-center rounded-full text-ink active:bg-surface-3', className)}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Surfaces                                                            */
/* ------------------------------------------------------------------ */

export function Card({ className, children, onClick, as = 'div' }: { className?: string; children: ReactNode; onClick?: () => void; as?: 'div' | 'button' }) {
  const cls = cx('rounded-[var(--radius-card)] bg-surface shadow-card', onClick && 'press text-left w-full', className);
  if (onClick || as === 'button') {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {children}
      </button>
    );
  }
  return <div className={cls}>{children}</div>;
}

export function CardLink({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={cx('press block rounded-[var(--radius-card)] bg-surface shadow-card', className)}>
      {children}
    </Link>
  );
}

export function SectionHeader({ title, action, to, subtitle }: { title: string; action?: string; to?: string; subtitle?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 px-1">
      <div>
        <h2 className="text-[17px] font-bold tracking-tight text-ink">{title}</h2>
        {subtitle && <p className="text-sm text-ink-3">{subtitle}</p>}
      </div>
      {action && to && (
        <Link to={to} className="press flex shrink-0 items-center gap-0.5 text-sm font-semibold text-primary">
          {action}
          <ChevronRight className="size-4" />
        </Link>
      )}
    </div>
  );
}

export function ListRow({
  icon,
  title,
  subtitle,
  right,
  to,
  onClick,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
  to?: string;
  onClick?: () => void;
  className?: string;
}) {
  const inner = (
    <>
      {icon && <div className="shrink-0">{icon}</div>}
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold text-ink">{title}</div>
        {subtitle && <div className="truncate text-sm text-ink-3">{subtitle}</div>}
      </div>
      {right ?? ((to || onClick) && <ChevronRight className="size-5 shrink-0 text-ink-3" />)}
    </>
  );
  const cls = cx('flex w-full items-center gap-3 px-4 py-3 text-left', (to || onClick) && 'press active:bg-surface-3', className);
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

export function IconTile({ children, color = 'var(--primary)', soft, size = 'md' }: { children: ReactNode; color?: string; soft?: string; size?: 'sm' | 'md' | 'lg' }) {
  const sizes = { sm: 'size-9 rounded-xl', md: 'size-11 rounded-2xl', lg: 'size-14 rounded-2xl' };
  return (
    <div className={cx('flex items-center justify-center', sizes[size])} style={{ color, background: soft ?? `color-mix(in srgb, ${color} 14%, transparent)` }}>
      {children}
    </div>
  );
}

export function Pill({ children, tone = 'green', className }: { children: ReactNode; tone?: 'green' | 'earth' | 'red' | 'amber' | 'blue' | 'gray'; className?: string }) {
  const tones = {
    green: 'bg-primary-soft text-on-primary-soft',
    earth: 'bg-[color-mix(in_srgb,var(--earth)_16%,transparent)] text-earth dark:text-[#d8b593]',
    red: 'bg-danger-soft text-danger',
    amber: 'bg-warning-soft text-warning',
    blue: 'bg-info-soft text-info',
    gray: 'bg-surface-3 text-ink-2',
  };
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)}>{children}</span>;
}

export function Stat({ label, value, icon, tone }: { label: string; value: ReactNode; icon?: ReactNode; tone?: string }) {
  return (
    <div className="rounded-2xl bg-surface p-3.5 shadow-card">
      <div className="flex items-center gap-2 text-ink-3">
        {icon && <span style={{ color: tone }}>{icon}</span>}
        <span className="text-xs font-medium">{label}</span>
      </div>
      <div className="mt-1 text-xl font-bold tracking-tight text-ink">{value}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Progress                                                            */
/* ------------------------------------------------------------------ */

export function ProgressBar({ value, className, color = 'var(--primary)', track = 'var(--surface-3)', height = 8 }: { value: number; className?: string; color?: string; track?: string; height?: number }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className={cx('w-full overflow-hidden rounded-full', className)} style={{ background: track, height }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function ProgressRing({ value, size = 64, stroke = 7, color = 'var(--primary)', track = 'var(--surface-3)', children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset 600ms ease' }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Empty / loading                                                     */
/* ------------------------------------------------------------------ */

export function EmptyState({ icon, title, message, action }: { icon: ReactNode; title: string; message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-line bg-surface/60 px-6 py-8 text-center">
      <div className="mb-3 flex size-16 items-center justify-center rounded-full bg-primary-soft text-primary">{icon}</div>
      <h3 className="text-base font-bold text-ink">{title}</h3>
      <p className="mt-1 max-w-xs text-sm text-ink-2">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-ink-3" role="status">
      <Loader2 className="size-5 animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-2xl bg-surface-3', className)} />;
}

/* ------------------------------------------------------------------ */
/* Forms                                                               */
/* ------------------------------------------------------------------ */

export function Field({ label, hint, error, children, htmlFor, optional }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; htmlFor?: string; optional?: boolean }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="flex items-center gap-1.5 text-sm font-semibold text-ink-2">
        {label}
        {optional && <span className="text-xs font-normal text-ink-3">(optional)</span>}
      </label>
      {children}
      {error ? <p className="text-xs font-medium text-danger">{error}</p> : hint ? <p className="text-xs text-ink-3">{hint}</p> : null}
    </div>
  );
}

const inputCls =
  'w-full rounded-2xl border border-line bg-surface px-4 py-3 text-ink placeholder:text-ink-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { suffix?: string; prefix?: string }>(function Input({ className, suffix, prefix, ...rest }, ref) {
  if (suffix || prefix) {
    return (
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm text-ink-3">{prefix}</span>}
        <input ref={ref} className={cx(inputCls, prefix && 'pl-12', suffix && 'pr-14', className)} {...rest} />
        {suffix && <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-ink-3">{suffix}</span>}
      </div>
    );
  }
  return <input ref={ref} className={cx(inputCls, className)} {...rest} />;
});

export function TextArea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(inputCls, 'min-h-24 resize-y leading-relaxed', className)} {...rest} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(inputCls, 'appearance-none bg-[length:16px] bg-[right_1rem_center] bg-no-repeat pr-10', className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%237b8a82' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...rest}>
      {children}
    </select>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <label htmlFor={id} className={cx('flex cursor-pointer items-center gap-3', disabled && 'opacity-50')}>
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-ink">{label}</div>
        {description && <div className="text-sm text-ink-3">{description}</div>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-primary' : 'bg-line')}
      >
        <span className={cx('absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')} />
      </button>
    </label>
  );
}

export function Chips<T extends string>({ options, value, onChange, className }: { options: { value: T; label: string; icon?: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cx('no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            'press flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors',
            value === o.value ? 'border-primary bg-primary text-white dark:text-night' : 'border-line bg-surface text-ink-2',
          )}
          aria-pressed={value === o.value}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-2xl bg-surface-3 p-1" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx('flex-1 rounded-xl px-2 py-2 text-sm font-semibold transition', value === o.value ? 'bg-surface text-ink shadow-card' : 'text-ink-3')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Notice({ tone = 'info', icon, children }: { tone?: 'info' | 'warning' | 'success' | 'danger'; icon?: ReactNode; children: ReactNode }) {
  const tones = {
    info: 'bg-info-soft text-info',
    warning: 'bg-warning-soft text-warning',
    success: 'bg-primary-soft text-on-primary-soft',
    danger: 'bg-danger-soft text-danger',
  };
  return (
    <div className={cx('flex gap-2.5 rounded-2xl px-4 py-3 text-sm leading-relaxed', tones[tone])}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
