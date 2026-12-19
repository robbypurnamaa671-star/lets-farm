import { currencyInfo, useSettings } from '../lib/settings';
import { Input } from './ui';

/** Parses what the user typed into a number, honouring the currency's decimals. */
export function parseMoney(raw: string, decimals: number): number | null {
  const s = raw.trim();
  if (!s) return null;
  if (decimals === 0) {
    const digits = s.replace(/\D/g, '');
    return digits ? Number(digits) : null;
  }
  const cleaned = s.replace(/[^\d.]/g, '');
  const [int, ...rest] = cleaned.split('.');
  const normalized = rest.length ? `${int}.${rest.join('').slice(0, decimals)}` : int;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

function groupDigits(s: string, sep: string) {
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

/** Formats raw text while typing: 500000 → 500.000 for Rupiah. */
export function formatMoneyInput(raw: string, decimals: number): string {
  if (decimals === 0) {
    const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    return digits ? groupDigits(digits, '.') : '';
  }
  const cleaned = raw.replace(/[^\d.]/g, '');
  const [int, ...rest] = cleaned.split('.');
  const intPart = int.replace(/^0+(?=\d)/, '');
  return rest.length ? `${groupDigits(intPart, ',')}.${rest.join('').slice(0, decimals)}` : groupDigits(intPart, ',');
}

export function MoneyInput({ value, onChange, placeholder, id }: { value: string; onChange: (v: string) => void; placeholder?: string; id?: string }) {
  const settings = useSettings();
  const info = currencyInfo(settings.currency);
  const symbol = info.code === 'IDR' ? 'Rp' : info.code;
  return (
    <Input
      id={id}
      inputMode={info.decimals ? 'decimal' : 'numeric'}
      prefix={symbol}
      value={value}
      placeholder={placeholder ?? '0'}
      onChange={(e) => onChange(formatMoneyInput(e.target.value, info.decimals))}
    />
  );
}

export function moneyToInput(n: number | null | undefined, decimals: number): string {
  if (n == null) return '';
  return formatMoneyInput(decimals ? n.toFixed(decimals) : String(Math.round(n)), decimals);
}
