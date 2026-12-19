import { useSyncExternalStore } from 'react';

/**
 * Lightweight preferences kept in LocalStorage (never large data).
 */
export type ThemePref = 'system' | 'light' | 'dark';

export interface AppSettings {
  theme: ThemePref;
  onboardingDone: boolean;
  currency: string;
  notificationsEnabled: boolean;
  defaultReminderTime: string; // HH:mm
  showInspiration: boolean;
  lastBackupAt: number | null;
}

export const CURRENCIES: { code: string; label: string; locale: string; decimals: number }[] = [
  { code: 'IDR', label: 'Indonesian Rupiah (Rp)', locale: 'id-ID', decimals: 0 },
  { code: 'MYR', label: 'Malaysian Ringgit (RM)', locale: 'ms-MY', decimals: 2 },
  { code: 'SGD', label: 'Singapore Dollar (S$)', locale: 'en-SG', decimals: 2 },
  { code: 'PHP', label: 'Philippine Peso (₱)', locale: 'en-PH', decimals: 2 },
  { code: 'THB', label: 'Thai Baht (฿)', locale: 'th-TH', decimals: 2 },
  { code: 'VND', label: 'Vietnamese Dong (₫)', locale: 'vi-VN', decimals: 0 },
  { code: 'USD', label: 'US Dollar ($)', locale: 'en-US', decimals: 2 },
  { code: 'EUR', label: 'Euro (€)', locale: 'de-DE', decimals: 2 },
];

const KEY = 'letsfarm.settings.v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  onboardingDone: false,
  currency: 'IDR',
  notificationsEnabled: true,
  defaultReminderTime: '07:00',
  showInspiration: true,
  lastBackupAt: null,
};

function safeStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function read(): AppSettings {
  const s = safeStorage();
  if (!s) return { ...DEFAULT_SETTINGS };
  try {
    const raw = s.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

let current: AppSettings = read();
const listeners = new Set<() => void>();

export function getSettings(): AppSettings {
  return current;
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  current = { ...current, ...patch };
  try {
    safeStorage()?.setItem(KEY, JSON.stringify(current));
  } catch {
    /* storage full or unavailable: keep in memory */
  }
  listeners.forEach((l) => l());
  return current;
}

export function subscribeSettings(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSettings(): AppSettings {
  return useSyncExternalStore(subscribeSettings, getSettings, getSettings);
}

export function currencyInfo(code = current.currency) {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

/** Formats an amount in the selected currency. Rupiah uses no decimals. */
export function formatMoney(amount: number, code = current.currency): string {
  const info = currencyInfo(code);
  const value = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(info.locale, {
      style: 'currency',
      currency: info.code,
      minimumFractionDigits: info.decimals,
      maximumFractionDigits: info.decimals,
    }).format(value);
  } catch {
    return `${info.code} ${value.toFixed(info.decimals)}`;
  }
}

export function formatNumber(n: number, maxDecimals = 2): string {
  if (!Number.isFinite(n)) return '0';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: maxDecimals }).format(n);
}
