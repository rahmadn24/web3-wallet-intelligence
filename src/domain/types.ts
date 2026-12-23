import type { ChainConfig } from './chains';
import type { TokenConfig } from './tokens';

export interface TokenBalance {
  token: TokenConfig;
  raw: bigint;
  amount: number;
  priceUsd: number | null;
  valueUsd: number | null;
}

export interface TransferRow {
  hash: string;
  symbol: string;
  direction: 'in' | 'out';
  counterparty: string;
  amount: string;
  blockNumber: bigint;
}

export interface PriceQuote {
  byId: Record<string, number>;
  fetchedAt: Date;
  source: string;
}

export interface Snapshot {
  address: string;
  chain: ChainConfig;
  nativeRaw: bigint;
  nativeAmount: number;
  nativePriceUsd: number | null;
  nativeValueUsd: number | null;
  txCount: number;
  isContract: boolean;
  isDelegatedEoa: boolean;
  latestBlock: bigint;
  gasPriceWei: bigint;
  tokens: TokenBalance[];
  transfers: TransferRow[];
  scannedBlocks: bigint;
  prices: PriceQuote | null;
  fetchedAt: Date;
}
