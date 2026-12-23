# Learning notes: how ChainLens reads a wallet

These notes map this codebase to the concepts underneath it. They are a study
map tied to real code, not a claim of protocol or Solidity expertise. There is
no Solidity in this repo.

## Architecture map

```
InputBand (address + network)
  -> App.analyze()                src/App.tsx
  -> fetchSnapshot(chain, addr)   src/services/snapshot.ts
       |- viem public client with fallback transports (public RPCs)
       |- eth_getBalance, eth_getTransactionCount, eth_getCode,
       |  eth_blockNumber, eth_gasPrice            (parallel reads)
       |- ERC-20 balanceOf per curated token       src/domain/tokens.ts
       |- eth_getLogs Transfer in/out, bounded range, shrink on failure
       '- fetchPrices() DefiLlama public API       src/services/prices.ts
  -> portfolioTotals(snapshot)    src/domain/portfolio.ts
  -> buildInsights(snapshot)      src/domain/summary.ts
  -> Results (KPI, portfolio, insight rail, transfers)
```

Domain logic (`src/domain/`) has no network or React imports, so it is unit
tested directly in `src/__tests__/domain.test.ts`. Services (`src/services/`)
own all I/O. Components only render.

## Concepts, tied to code

### Accounts: EOA, contract, delegated EOA

An EVM address is 20 bytes. An externally owned account (EOA) is controlled
by a private key and has no code. A contract account has bytecode. Since
EIP-7702, an EOA can also carry a delegation designator: code that starts
with `0xef0100` followed by a contract address, meaning the EOA temporarily
behaves like that contract.

In ChainLens: `eth_getCode` in `fetchSnapshot`. Empty code means EOA,
`0xef0100...` means delegated EOA, anything else means contract. The demo
address is a delegated EOA, which is why the label matters.

### Native balance, nonce, block, gas

- `eth_getBalance` returns wei (1 ETH = 10^18 wei). Formatting from raw
  integer units lives in `formatUnits` (`src/domain/format.ts`); floats are
  only used for USD estimates, never for the balance itself.
- `eth_getTransactionCount` is the nonce: how many transactions the account
  has sent. ChainLens uses it as an activity signal, with visible bands in
  `activityLevel` (`src/domain/summary.ts`).
- `eth_blockNumber` anchors "how fresh is this snapshot".
- `eth_gasPrice` is the current price per unit of gas. A simple transfer
  costs 21,000 gas, so the gas-readiness rule compares the native balance
  against `gasPrice * 210,000` (about ten simple transfers) and prints that
  threshold in the UI.

### ERC-20 balanceOf and ABI encoding

ERC-20 balances are not stored by the protocol; each token contract keeps its
own ledger. Reading one means calling `balanceOf(address)` on the token
contract via `eth_call`. The ABI encodes the call as a 4-byte function
selector plus padded arguments, and the result as a 32-byte integer in the
token's smallest unit (USDC and USDT use 6 decimals, WETH uses 18).

In ChainLens: `ERC20_BALANCE_ABI` and `readContract` in
`src/services/snapshot.ts`, the registry in `src/domain/tokens.ts`. viem
handles encoding and decoding; the registry records where each contract
address came from (Circle for USDC, Tether and USDT0 deployments for USDT,
the canonical wrapper for WETH) because a token symbol alone proves nothing:
anyone can deploy a token called USDC.

### Event logs and Transfer

Contracts emit logs. ERC-20 `Transfer(address,address,uint256)` has the event
signature hash as topic 0 and the indexed `from` and `to` addresses as
topics 1 and 2, so `eth_getLogs` can filter "transfers out of this address"
and "transfers into this address" server-side.

In ChainLens: `fetchTransfers` queries both directions for the curated token
contracts over a bounded recent range, deduplicates by transaction hash and
log index, and shrinks the range (for example 5,000 to 2,000 to 500 blocks)
when a public RPC rejects a wide query. The scanned range is printed in the
UI because a bounded scan is not full history, and pretending otherwise
would be dishonest data.

### Chain ID and networks

Each network has a chain ID (Ethereum 1, Base 8453, Arbitrum 42161, Polygon
137). The same address exists on every EVM network but means a different
account state on each: balances, tokens, and nonce are per chain. That is
why the network is part of the shareable URL (`?address=...&network=base`)
and why ChainLens reads through the selected network's RPC instead of asking
the wallet to switch chains.

### RPC endpoints and fallbacks

A JSON-RPC endpoint is just an HTTP API in front of a node. Public endpoints
are rate limited and occasionally down, so `src/domain/chains.ts` lists
several per network and viem's `fallback` transport tries the next one when
a request fails. No API key is required, which also means no secret can leak
from the static bundle.

### The read-only boundary

ChainLens never holds keys and never signs. The wallet connection
(`src/services/wallet.ts`) calls only `eth_requestAccounts` and
`eth_chainId` on the injected EIP-1193 provider. Every chain read is a view
operation (`eth_getBalance`, `eth_call`, `eth_getLogs`, and friends). There
is no code path that can construct or send a transaction, which is a stronger
guarantee than a promise in the UI text.

### Prices and honest partial totals

Balances are facts from the chain. USD values are estimates from the
DefiLlama public price API (`src/services/prices.ts`), labeled with source
and fetch time. If prices fail, values render as a dash. If some holdings
have no price, the total is labeled partial and the insight rail says the
total is a lower bound. `portfolioTotals` in `src/domain/portfolio.ts` keeps
priced and unpriced holdings separate so the UI cannot accidentally present
a partial sum as a complete one.

## Five exercises, in order

Each one starts from this code and stays read-only.

1. **Trace one read end to end.** Pick the native balance. Follow it from
   `fetchSnapshot` to the KPI card. Then break it on purpose: point the
   first Ethereum RPC URL at an invalid host and confirm the fallback
   transport still returns a balance. Note which error you see when all
   endpoints are invalid.
2. **Add a token to the registry.** Choose a token on one network, verify its
   contract address from the issuer's own documentation (not a search
   snippet), add it to `src/domain/tokens.ts` with decimals and source, and
   check the balance against a block explorer for the demo address.
3. **Change a rule and its test.** In `buildInsights`, change the gas
   readiness rule from ten simple transfers to one ERC-20 transfer (about
   65,000 gas). Update the evidence text, the printed threshold, and the
   unit test so all three agree.
4. **Widen the transfer scan honestly.** Raise `transferScanBlocks` for one
   network until a public RPC rejects the range. Observe the shrink-and-retry
   path, then decide what range you would ship and write the reason in the
   panel helper text.
5. **Add a network.** Add one more EVM network to `CHAINS` with public RPC
   fallbacks, its native symbol, a price id that the DefiLlama API actually
   returns, and at least USDC from Circle's list. Verify the segmented
   control, share URL, and insight rail still behave at mobile width.

## Interview talking points, honestly scoped

What this project proves: EIP-1193 wallet handling with a read-only
boundary, JSON-RPC reads with fallback transports, ERC-20 `balanceOf`
decoding, Transfer log filtering with bounded ranges, exact unit formatting,
deterministic summary rules with visible thresholds, and honest handling of
missing prices.

What it does not prove: writing or auditing Solidity, protocol design,
production indexing, or operating infrastructure for other people's funds.
Saying so plainly is part of the point.
