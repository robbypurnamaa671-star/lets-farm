import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useBackHandler } from '../lib/backstack';
import { Button, IconButton, cx } from './ui';

let openCount = 0;

function useBodyLock(open: boolean) {
  useEffect(() => {
    if (!open) return;
    openCount++;
    document.body.style.overflow = 'hidden';
    return () => {
      openCount--;
      if (openCount <= 0) document.body.style.overflow = '';
    };
  }, [open]);
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'auto',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'auto' | 'full';
}) {
  useBackHandler(open, onClose);
  useBodyLock(open);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="animate-fade absolute inset-0 bg-black/45" onClick={onClose} />
      <div
        className={cx(
          'animate-sheet relative flex w-full max-w-lg flex-col rounded-t-[28px] bg-bg shadow-float',
          size === 'full' ? 'h-[94dvh]' : 'max-h-[92dvh]',
        )}
      >
        <div className="flex items-center justify-between gap-2 px-5 pt-3 pb-2">
          <div className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-line" />
          <h2 className="mt-2 text-lg font-bold tracking-tight text-ink">{title}</h2>
          <IconButton label="Close" onClick={onClose} className="mt-2 -mr-2">
            <X className="size-5" />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">{children}</div>
        {footer && <div className="border-t border-line bg-bg px-5 pt-3" style={{ paddingBottom: 'calc(12px + var(--safe-bottom))' }}>{footer}</div>}
        {!footer && <div style={{ height: 'var(--safe-bottom)' }} />}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger,
  onConfirm,
  onCancel,
  busy,
  children,
}: {
  open: boolean;
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  children?: ReactNode;
}) {
  useBackHandler(open, onCancel);
  useBodyLock(open);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-6" role="alertdialog" aria-modal="true" aria-label={title}>
      <div className="animate-fade absolute inset-0 bg-black/50" onClick={onCancel} />
      <div className="animate-pop relative w-full max-w-sm rounded-3xl bg-surface p-6 shadow-float">
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        {message && <div className="mt-2 text-sm leading-relaxed text-ink-2">{message}</div>}
        {children && <div className="mt-3">{children}</div>}
        <div className="mt-6 flex gap-3">
          <Button variant="secondary" block onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} block onClick={onConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
