import type { Snapshot, TokenBalance } from './types';

export interface PortfolioTotals {
  pricedValueUsd: number;
  pricedCount: number;
  unpricedCount: number;
  stablecoinValueUsd: number;
  stablecoinSharePercent: number | null;
  topToken: { symbol: string; sharePercent: number } | null;
  partial: boolean;
}

export function portfolioTotals(s: Snapshot): PortfolioTotals {
  const pricedTokens = s.tokens.filter((t) => t.valueUsd !== null && t.raw > 0n);
  const unpriced = s.tokens.filter((t) => t.valueUsd === null && t.raw > 0n);
  const tokenValue = pricedTokens.reduce((sum, t) => sum + (t.valueUsd ?? 0), 0);
  const nativeValue = s.nativeValueUsd ?? 0;
  const total = tokenValue + nativeValue;
  const stable = pricedTokens
    .filter((t) => t.token.stablecoin)
    .reduce((sum, t) => sum + (t.valueUsd ?? 0), 0);

  let top: PortfolioTotals['topToken'] = null;
  const candidates: { symbol: string; value: number }[] = pricedTokens.map((t) => ({
    symbol: t.token.symbol, value: t.valueUsd ?? 0,
  }));
  if (nativeValue > 0) candidates.push({ symbol: s.chain.nativeSymbol, value: nativeValue });
  for (const c of candidates) {
    const share = total > 0 ? (c.value / total) * 100 : 0;
    if (!top || share > top.sharePercent) top = { symbol: c.symbol, sharePercent: share };
  }

  return {
    pricedValueUsd: total,
    pricedCount: pricedTokens.length + (s.nativeValueUsd !== null ? 1 : 0),
    unpricedCount: unpriced.length + (s.nativeValueUsd === null && s.nativeRaw > 0n ? 1 : 0),
    stablecoinValueUsd: stable,
    stablecoinSharePercent: total > 0 ? (stable / total) * 100 : null,
    topToken: top,
    partial: unpriced.length > 0 || (s.nativeValueUsd === null && s.nativeRaw > 0n),
  };
}

export function sortTokens(tokens: TokenBalance[], by: 'value' | 'name'): TokenBalance[] {
  const copy = [...tokens];
  if (by === 'name') return copy.sort((a, b) => a.token.symbol.localeCompare(b.token.symbol));
  return copy.sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1));
}
