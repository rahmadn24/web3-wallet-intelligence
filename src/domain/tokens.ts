import type { NetworkId } from './chains';

export interface TokenConfig {
  symbol: string;
  name: string;
  address: `0x${string}`;
  decimals: number;
  stablecoin: boolean;
  priceId: string;
  source: string;
}

// Curated registry. USDC addresses are Circle's published list
// (developers.circle.com/stablecoins/usdc-contract-addresses).
// USDT addresses match Tether's supported-protocols list for Ethereum and
// the USDT0 deployments on Arbitrum and Polygon. WETH is the canonical
// wrapper per network. No address here was invented.
export const TOKENS: Record<NetworkId, TokenConfig[]> = {
  ethereum: [
    { symbol: 'USDC', name: 'USD Coin', address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6, stablecoin: true, priceId: 'coingecko:usd-coin', source: 'Circle' },
    { symbol: 'USDT', name: 'Tether USD', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6, stablecoin: true, priceId: 'coingecko:tether', source: 'Tether' },
    { symbol: 'WETH', name: 'Wrapped Ether', address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', decimals: 18, stablecoin: false, priceId: 'coingecko:ethereum', source: 'Canonical WETH9' },
  ],
  base: [
    { symbol: 'USDC', name: 'USD Coin', address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', decimals: 6, stablecoin: true, priceId: 'coingecko:usd-coin', source: 'Circle' },
    { symbol: 'WETH', name: 'Wrapped Ether', address: '0x4200000000000000000000000000000000000006', decimals: 18, stablecoin: false, priceId: 'coingecko:ethereum', source: 'Base predeploy' },
  ],
  arbitrum: [
    { symbol: 'USDC', name: 'USD Coin', address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6, stablecoin: true, priceId: 'coingecko:usd-coin', source: 'Circle' },
    { symbol: 'USDT', name: 'Tether USD', address: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', decimals: 6, stablecoin: true, priceId: 'coingecko:tether', source: 'USDT0 deployment' },
    { symbol: 'WETH', name: 'Wrapped Ether', address: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', decimals: 18, stablecoin: false, priceId: 'coingecko:ethereum', source: 'Arbitrum canonical' },
  ],
  polygon: [
    { symbol: 'USDC', name: 'USD Coin', address: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', decimals: 6, stablecoin: true, priceId: 'coingecko:usd-coin', source: 'Circle' },
    { symbol: 'USDT', name: 'Tether USD', address: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', decimals: 6, stablecoin: true, priceId: 'coingecko:tether', source: 'USDT0 deployment' },
    { symbol: 'WETH', name: 'Wrapped Ether (bridged)', address: '0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619', decimals: 18, stablecoin: false, priceId: 'coingecko:ethereum', source: 'Polygon bridged' },
  ],
};
