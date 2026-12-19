export type ToastKind = 'success' | 'info' | 'error' | 'celebrate';

export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
}

type Listener = (t: Toast) => void;
const listeners = new Set<Listener>();
let seq = 1;

export function toast(title: string, message?: string, kind: ToastKind = 'success') {
  const t: Toast = { id: seq++, kind, title, message };
  listeners.forEach((l) => l(t));
}

export function onToast(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
