import type { PriceQuote } from '../domain/types';

// DefiLlama coins API: public, no key. Verified live before shipping.
// Prices are estimates and are hidden when unavailable, never guessed.
const PRICE_IDS = [
  'coingecko:ethereum',
  'coingecko:polygon-ecosystem-token',
  'coingecko:usd-coin',
  'coingecko:tether',
];

export async function fetchPrices(): Promise<PriceQuote | null> {
  try {
    const res = await fetch(`https://coins.llama.fi/prices/current/${PRICE_IDS.join(',')}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { coins?: Record<string, { price?: number }> };
    const byId: Record<string, number> = {};
    for (const [id, coin] of Object.entries(data.coins ?? {})) {
      if (typeof coin.price === 'number' && coin.price > 0) byId[id] = coin.price;
    }
    if (Object.keys(byId).length === 0) return null;
    return { byId, fetchedAt: new Date(), source: 'DefiLlama public price API' };
  } catch {
    return null;
  }
}
