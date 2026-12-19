import { useEffect, useRef } from 'react';

/**
 * A stack of "close" handlers for overlays (sheets, dialogs, menus). The
 * Android back button closes the top-most overlay before navigating back.
 */
type Handler = () => void;
const stack: { id: number; handler: { current: Handler } }[] = [];
let seq = 0;

export function useBackHandler(active: boolean, handler: Handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    const id = ++seq;
    stack.push({ id, handler: ref });
    return () => {
      const i = stack.findIndex((s) => s.id === id);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [active]);
}

/** Returns true when an overlay consumed the back press. */
export function handleBackPress(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.handler.current();
  return true;
}
