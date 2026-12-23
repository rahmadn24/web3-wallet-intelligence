export function isEvmAddress(value: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(value.trim());
}

export function shortAddress(address: string): string {
  if (address.length < 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

// Exact decimal rendering from raw integer units, trimmed for display.
export function formatUnits(raw: bigint, decimals: number, maxFraction = 6): string {
  const negative = raw < 0n;
  const abs = negative ? -raw : raw;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const frac = abs % base;
  let fracStr = frac.toString().padStart(decimals, '0').slice(0, maxFraction).replace(/0+$/, '');
  if (whole === 0n && frac > 0n && fracStr === '') fracStr = '<0.000001'.slice(1);
  const wholeStr = whole.toLocaleString('en-US');
  const out = fracStr ? `${wholeStr}.${fracStr}` : wholeStr;
  return negative ? `-${out}` : out;
}

export function unitsToNumber(raw: bigint, decimals: number): number {
  return Number(raw) / 10 ** decimals;
}

export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (value > 0 && value < 0.01) return '<$0.01';
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
}

export function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${value.toFixed(1)}%`;
}
