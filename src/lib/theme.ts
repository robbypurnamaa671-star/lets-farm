import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { getSettings, subscribeSettings } from './settings';
import { isNative } from './platform';

function prefersDark(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

export function isDarkActive(): boolean {
  const t = getSettings().theme;
  return t === 'dark' || (t === 'system' && prefersDark());
}

let lastDark: boolean | null = null;

export function applyTheme() {
  const dark = isDarkActive();
  if (dark === lastDark) return;
  lastDark = dark;
  document.documentElement.classList.toggle('dark', dark);
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', dark ? '#111C17' : '#F8F7EF');
  if (isNative()) {
    // Light icons on dark backgrounds and vice versa.
    SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined);
  }
}

let installed = false;
export function installThemeWatcher() {
  if (installed) return;
  installed = true;
  subscribeSettings(applyTheme);
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
}
