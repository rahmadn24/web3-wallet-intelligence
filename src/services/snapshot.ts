import {
  createPublicClient, fallback, http, parseAbiItem,
  type Address, type PublicClient,
} from 'viem';
import type { ChainConfig } from '../domain/chains';
import { TOKENS } from '../domain/tokens';
import { formatUnits, unitsToNumber } from '../domain/format';
import type { Snapshot, TokenBalance, TransferRow } from '../domain/types';
import { fetchPrices } from './prices';

const ERC20_BALANCE_ABI = [
  {
    type: 'function', name: 'balanceOf', stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const;

const TRANSFER_EVENT = parseAbiItem(
  'event Transfer(address indexed from, address indexed to, uint256 value)',
);

function clientFor(chain: ChainConfig): PublicClient {
  return createPublicClient({
    transport: fallback(chain.rpcUrls.map((url) => http(url, { timeout: 12_000, retryCount: 0 }))),
  }) as PublicClient;
}

async function fetchTransfers(
  client: PublicClient, chain: ChainConfig, address: Address, latestBlock: bigint,
): Promise<{ transfers: TransferRow[]; scannedBlocks: bigint }> {
  const tokenByAddress = new Map(TOKENS[chain.id].map((t) => [t.address.toLowerCase(), t]));
  const contracts = TOKENS[chain.id].map((t) => t.address);
  // Public RPCs cap eth_getLogs ranges differently, so shrink and retry
  // instead of failing the whole snapshot.
  for (const range of [chain.transferScanBlocks, 2000n, 500n]) {
    const fromBlock = latestBlock > range ? latestBlock - range : 0n;
    try {
      const [outLogs, inLogs] = await Promise.all([
        client.getLogs({ address: contracts, event: TRANSFER_EVENT, args: { from: address }, fromBlock, toBlock: latestBlock }),
        client.getLogs({ address: contracts, event: TRANSFER_EVENT, args: { to: address }, fromBlock, toBlock: latestBlock }),
      ]);
      const seen = new Set<string>();
      const rows: TransferRow[] = [];
      const push = (log: (typeof outLogs)[number], direction: 'in' | 'out') => {
        const key = `${log.transactionHash}-${log.logIndex}`;
        if (seen.has(key)) return;
        seen.add(key);
        const token = tokenByAddress.get(log.address.toLowerCase());
        if (!token || !log.args.from || !log.args.to || log.args.value === undefined) return;
        rows.push({
          hash: log.transactionHash ?? '',
          symbol: token.symbol,
          direction,
          counterparty: direction === 'in' ? log.args.from : log.args.to,
          amount: formatUnits(log.args.value, token.decimals),
          blockNumber: log.blockNumber ?? 0n,
        });
      };
      outLogs.forEach((l) => push(l, 'out'));
      inLogs.forEach((l) => push(l, 'in'));
      rows.sort((a, b) => Number(b.blockNumber - a.blockNumber));
      return { transfers: rows.slice(0, 12), scannedBlocks: range };
    } catch {
      // try a smaller range
    }
  }
  return { transfers: [], scannedBlocks: 0n };
}

export async function fetchSnapshot(chain: ChainConfig, address: string): Promise<Snapshot> {
  const client = clientFor(chain);
  const addr = address as Address;
  const [nativeRaw, txCount, code, latestBlock, gasPriceWei, prices] = await Promise.all([
    client.getBalance({ address: addr }),
    client.getTransactionCount({ address: addr }),
    client.getCode({ address: addr }),
    client.getBlockNumber(),
    client.getGasPrice(),
    fetchPrices(),
  ]);

  const tokenRaws = await Promise.all(
    TOKENS[chain.id].map(async (token) => {
      try {
        const raw = await client.readContract({
          address: token.address, abi: ERC20_BALANCE_ABI,
          functionName: 'balanceOf', args: [addr],
        });
        return { token, raw };
      } catch {
        return { token, raw: 0n };
      }
    }),
  );

  const tokens: TokenBalance[] = tokenRaws.map(({ token, raw }) => {
    const amount = unitsToNumber(raw, token.decimals);
    const priceUsd = prices?.byId[token.priceId] ?? null;
    return {
      token, raw, amount, priceUsd,
      valueUsd: priceUsd !== null ? amount * priceUsd : null,
    };
  });

  const { transfers, scannedBlocks } = await fetchTransfers(client, chain, addr, latestBlock);
  const nativeAmount = unitsToNumber(nativeRaw, 18);
  const nativePriceUsd = prices?.byId[chain.nativePriceId] ?? null;

  return {
    address, chain, nativeRaw, nativeAmount, nativePriceUsd,
    nativeValueUsd: nativePriceUsd !== null ? nativeAmount * nativePriceUsd : null,
    txCount,
    // EIP-7702 delegation designator: an EOA pointing at contract code.
    isDelegatedEoa: Boolean(code && code.toLowerCase().startsWith('0xef0100')),
    isContract: Boolean(code && code !== '0x' && !code.toLowerCase().startsWith('0xef0100')),
    latestBlock, gasPriceWei, tokens, transfers, scannedBlocks,
    prices, fetchedAt: new Date(),
  };
}
