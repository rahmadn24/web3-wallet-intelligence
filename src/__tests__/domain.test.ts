import { describe, expect, it } from 'vitest';
import { CHAINS } from '../domain/chains';
import { formatUnits, isEvmAddress, shortAddress } from '../domain/format';
import { portfolioTotals } from '../domain/portfolio';
import { activityLevel, buildInsights } from '../domain/summary';
import { TOKENS } from '../domain/tokens';
import type { Snapshot } from '../domain/types';

const DEMO = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

function fakeSnapshot(overrides: Partial<Snapshot> = {}): Snapshot {
  const chain = CHAINS[0];
  return {
    address: DEMO, chain,
    nativeRaw: 2_000_000_000_000_000_000n, nativeAmount: 2,
    nativePriceUsd: 1500, nativeValueUsd: 3000,
    txCount: 42, isContract: false, isDelegatedEoa: false, latestBlock: 1000n,
    gasPriceWei: 10_000_000_000n,
    tokens: [
      { token: TOKENS.ethereum[0], raw: 1_000_000_000n, amount: 1000, priceUsd: 1, valueUsd: 1000 },
      { token: TOKENS.ethereum[1], raw: 0n, amount: 0, priceUsd: 1, valueUsd: 0 },
    ],
    transfers: [], scannedBlocks: 5000n,
    prices: { byId: {}, fetchedAt: new Date(), source: 'test' },
    fetchedAt: new Date(),
    ...overrides,
  };
}

describe('address validation', () => {
  it('accepts a checksummed address', () => expect(isEvmAddress(DEMO)).toBe(true));
  it('rejects short, non-hex, and ENS input', () => {
    expect(isEvmAddress('0x123')).toBe(false);
    expect(isEvmAddress('vitalik.eth')).toBe(false);
    expect(isEvmAddress('')).toBe(false);
  });
  it('shortens for display', () => expect(shortAddress(DEMO)).toBe('0xd8dA…6045'));
});

describe('formatUnits', () => {
  it('formats 18 and 6 decimals exactly', () => {
    expect(formatUnits(1_500_000_000_000_000_000n, 18)).toBe('1.5');
    expect(formatUnits(1_234_567n, 6)).toBe('1.234567');
    expect(formatUnits(0n, 18)).toBe('0');
    expect(formatUnits(1_000_000_000_000n, 6)).toBe('1,000,000');
  });
});

describe('portfolioTotals', () => {
  it('computes stablecoin concentration over priced value', () => {
    const t = portfolioTotals(fakeSnapshot());
    expect(t.pricedValueUsd).toBe(4000);
    expect(t.stablecoinSharePercent).toBeCloseTo(25);
    expect(t.partial).toBe(false);
  });
  it('flags partial when a nonzero balance has no price', () => {
    const s = fakeSnapshot({
      tokens: [{ token: TOKENS.ethereum[0], raw: 5_000_000n, amount: 5, priceUsd: null, valueUsd: null }],
    });
    const t = portfolioTotals(s);
    expect(t.partial).toBe(true);
    expect(t.unpricedCount).toBe(1);
  });
});

describe('summary rules', () => {
  it('bands activity by nonce', () => {
    expect(activityLevel(0)).toContain('No outgoing');
    expect(activityLevel(5)).toBe('Light activity');
    expect(activityLevel(5000)).toBe('Very active account');
  });
  it('reports gas readiness with evidence and threshold', () => {
    const insights = buildInsights(fakeSnapshot());
    const gas = insights.find((i) => i.title.includes('Gas'));
    expect(gas?.title).toBe('Gas ready');
    expect(gas?.evidence).toContain('ETH');
    expect(gas?.threshold).toContain('210,000');
  });
  it('flags low gas and concentration', () => {
    const s = fakeSnapshot({ nativeRaw: 1n, nativeAmount: 0, nativeValueUsd: 0 });
    const titles = buildInsights(s).map((i) => i.title);
    expect(titles).toContain('Low gas balance');
    expect(titles.some((t) => t.startsWith('Concentrated in USDC'))).toBe(true);
  });
  it('never claims AI or advice in insight text', () => {
    const text = buildInsights(fakeSnapshot()).map((i) => `${i.title} ${i.evidence}`).join(' ');
    expect(text.toLowerCase()).not.toContain('ai ');
    expect(text).not.toContain('—');
  });
});
