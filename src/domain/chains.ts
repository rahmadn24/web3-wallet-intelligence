export type NetworkId = 'ethereum' | 'base' | 'arbitrum' | 'polygon';

export interface ChainConfig {
  id: NetworkId;
  name: string;
  chainId: number;
  nativeSymbol: string;
  nativePriceId: string;
  colorVar: string;
  rpcUrls: string[];
  explorerTxUrl: string;
  transferScanBlocks: bigint;
}

// Public RPC endpoints only. No API keys, no paid backend.
export const CHAINS: ChainConfig[] = [
  {
    id: 'ethereum', name: 'Ethereum', chainId: 1, nativeSymbol: 'ETH',
    nativePriceId: 'coingecko:ethereum', colorVar: 'var(--chain-eth)',
    rpcUrls: ['https://ethereum-rpc.publicnode.com', 'https://cloudflare-eth.com', 'https://rpc.ankr.com/eth'],
    explorerTxUrl: 'https://etherscan.io/tx/', transferScanBlocks: 5000n,
  },
  {
    id: 'base', name: 'Base', chainId: 8453, nativeSymbol: 'ETH',
    nativePriceId: 'coingecko:ethereum', colorVar: 'var(--chain-base)',
    rpcUrls: ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'],
    explorerTxUrl: 'https://basescan.org/tx/', transferScanBlocks: 10000n,
  },
  {
    id: 'arbitrum', name: 'Arbitrum', chainId: 42161, nativeSymbol: 'ETH',
    nativePriceId: 'coingecko:ethereum', colorVar: 'var(--chain-arb)',
    rpcUrls: ['https://arb1.arbitrum.io/rpc', 'https://arbitrum-one-rpc.publicnode.com'],
    explorerTxUrl: 'https://arbiscan.io/tx/', transferScanBlocks: 20000n,
  },
  {
    id: 'polygon', name: 'Polygon', chainId: 137, nativeSymbol: 'POL',
    nativePriceId: 'coingecko:polygon-ecosystem-token', colorVar: 'var(--chain-pol)',
    rpcUrls: ['https://polygon-bor-rpc.publicnode.com', 'https://polygon-rpc.com'],
    explorerTxUrl: 'https://polygonscan.com/tx/', transferScanBlocks: 5000n,
  },
];

export function chainById(id: string | null): ChainConfig {
  return CHAINS.find((c) => c.id === id) ?? CHAINS[0];
}
