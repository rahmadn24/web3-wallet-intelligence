import { formatUnits, formatUsd } from './format';
import { portfolioTotals } from './portfolio';
import type { Snapshot } from './types';

export interface Insight {
  title: string;
  evidence: string;
  threshold: string;
}

export function activityLevel(txCount: number): string {
  if (txCount === 0) return 'No outgoing transactions yet';
  if (txCount < 10) return 'Light activity';
  if (txCount < 100) return 'Moderate activity';
  if (txCount < 1000) return 'Active account';
  return 'Very active account';
}

// Deterministic rules over the visible snapshot. Not a model, not advice.
export function buildInsights(s: Snapshot): Insight[] {
  const totals = portfolioTotals(s);
  const out: Insight[] = [];

  if (totals.topToken && totals.topToken.sharePercent > 60) {
    out.push({
      title: `Concentrated in ${totals.topToken.symbol}`,
      evidence: `${totals.topToken.sharePercent.toFixed(1)}% of priced value sits in one asset.`,
      threshold: 'Rule: largest asset above 60% of priced value.',
    });
  }

  if (totals.stablecoinSharePercent !== null && totals.stablecoinValueUsd > 0) {
    out.push({
      title: 'Stablecoin concentration',
      evidence: `${formatUsd(totals.stablecoinValueUsd)} in stablecoins, ${totals.stablecoinSharePercent.toFixed(1)}% of priced value.`,
      threshold: 'Rule: USDC and USDT balances over total priced value.',
    });
  }

  // Gas readiness: enough native token for roughly ten simple transfers
  // at the current gas price (21,000 gas each).
  const neededWei = s.gasPriceWei * 210_000n;
  const gasReady = s.nativeRaw >= neededWei && s.nativeRaw > 0n;
  out.push({
    title: gasReady ? 'Gas ready' : 'Low gas balance',
    evidence: gasReady
      ? `${formatUnits(s.nativeRaw, 18)} ${s.chain.nativeSymbol} covers about ten simple transfers at the current gas price.`
      : `${formatUnits(s.nativeRaw, 18)} ${s.chain.nativeSymbol} may not cover ten simple transfers at the current gas price (${formatUnits(neededWei, 18)} ${s.chain.nativeSymbol} needed).`,
    threshold: 'Rule: native balance versus 210,000 gas at current gas price.',
  });

  out.push({
    title: activityLevel(s.txCount),
    evidence: `${s.txCount.toLocaleString('en-US')} outgoing transactions (nonce) on ${s.chain.name}. Account type: ${s.isContract ? 'contract' : s.isDelegatedEoa ? 'externally owned account with EIP-7702 delegation' : 'externally owned account'}.`,
    threshold: 'Rule: nonce bands 0, under 10, under 100, under 1,000, above.',
  });

  const counterpartyCounts = new Map<string, number>();
  for (const t of s.transfers) {
    const key = t.counterparty.toLowerCase();
    counterpartyCounts.set(key, (counterpartyCounts.get(key) ?? 0) + 1);
  }
  const repeated = [...counterpartyCounts.entries()].filter(([, n]) => n >= 3);
  if (repeated.length > 0) {
    const [addr, n] = repeated.sort((a, b) => b[1] - a[1])[0];
    out.push({
      title: 'Repeated counterparty',
      evidence: `${addr.slice(0, 6)}…${addr.slice(-4)} appears ${n} times in the scanned transfers.`,
      threshold: 'Rule: same counterparty at least 3 times in scanned range.',
    });
  }

  if (totals.unpricedCount > 0) {
    out.push({
      title: 'Total is a lower bound',
      evidence: `${totals.unpricedCount} holding${totals.unpricedCount === 1 ? '' : 's'} with a balance have no price, so the priced total understates the wallet.`,
      threshold: 'Rule: any nonzero balance without a public price.',
    });
  }

  if (s.transfers.length === 0) {
    out.push({
      title: 'No recent token transfers',
      evidence: `No curated-token Transfer events in the last ${s.scannedBlocks.toLocaleString('en-US')} blocks on ${s.chain.name}.`,
      threshold: 'Rule: bounded eth_getLogs scan, not full history.',
    });
  }

  return out.slice(0, 5);
}
