# ChainLens

Read any EVM wallet in one screen.

**Live demo:** https://rahmadn24.github.io/web3-wallet-intelligence/

![ChainLens desktop result](docs/screenshots/desktop-result-full.png)

## Problem

Checking a public wallet usually means opening an explorer, then another tab for tokens, then doing mental math on stablecoin exposure and gas. The data is public, but it is not readable at a glance, and most tools ask you to connect a wallet before showing anything.

## Features

- Analyze any public EVM address on Ethereum, Base, Arbitrum, or Polygon.
- Portfolio panel with native balance and curated token balances (USDC, USDT, WETH per network).
- Account type (EOA, EIP-7702 delegated EOA, or contract), nonce, latest block, and current gas price.
- Recent activity from curated-token Transfer events, newest first, over a bounded block range.
- Stablecoin concentration as a share of priced value.
- Gas readiness check against a plain, visible threshold.
- Rule-based risk notes written in human language, each with its evidence and threshold.
- Demo address, shareable snapshot links, copy link, copy summary.
- Optional read-only wallet connect that reads account and chain only. It never asks you to switch chains.

## How it works

The browser talks directly to public JSON-RPC endpoints. Balances come from `eth_getBalance` and ERC-20 `eth_call` reads for `balanceOf`. Account type comes from `eth_getCode`, activity from `eth_getLogs` Transfer events over a bounded recent block range, and gas from `eth_gasPrice`. Summaries and risk notes are deterministic rules over that public data, not a model, and the copy says so.

USD values are estimates from the DefiLlama public price API (no key). When prices are unavailable, balances are shown without a dollar estimate rather than a guessed one, and totals are labeled partial when a nonzero holding has no price.

## Architecture

React and TypeScript with Vite, [viem](https://viem.sh) for JSON-RPC, small modules per domain:

- `src/domain/chains.ts`: network config, public RPC endpoints with fallbacks.
- `src/domain/tokens.ts`: curated token registry. USDC addresses are Circle's published list, USDT matches Tether and USDT0 deployments, WETH is the canonical wrapper per network.
- `src/domain/format.ts`: address validation and exact unit formatting.
- `src/domain/portfolio.ts`: priced totals and stablecoin concentration.
- `src/domain/summary.ts`: deterministic insight rules with visible thresholds.
- `src/services/snapshot.ts`: read-only snapshot fetching (balance, nonce, code, block, gas, token balances, Transfer logs).
- `src/services/prices.ts`: public price estimates with honest unavailable state.
- `src/services/wallet.ts`: EIP-1193 connect that reads account and chain only.
- `src/components/`: header, input band, results (KPI, portfolio, insight rail, transfers).

Fonts (Sora, IBM Plex Mono) are self-hosted through Fontsource and bundled at build time. No backend, no API keys, no analytics.

## Run locally

```bash
npm install
npm test
npm run dev
# open the printed local URL, usually http://localhost:5173
```

Production build and preview:

```bash
npm run build
npm run preview
```

QA screenshots (desktop, tablet, mobile, empty, result, invalid states, with font-load and overflow checks):

```bash
npm run build && npm run preview -- --port 4173
node scripts/screenshots.mjs http://localhost:4173
```

## Data sources

Public RPC endpoints per network with fallbacks, replaceable in `src/domain/chains.ts`. Prices, when shown, come from the DefiLlama public price API and are hidden when unavailable instead of estimated. Token contract addresses are listed in `src/domain/tokens.ts` with their source.

## Limits

Activity scans a bounded recent block range of curated-token Transfer events, not full history, and the scanned range is printed in the UI. Token detection covers the curated registry, not every token an address may hold. Prices can be unavailable. This is a portfolio demo, not a production indexer, not a protocol, and it contains no Solidity.

## Security

No seed phrase, no private key, no signature requests, no transactions. The wallet connection reads only the account address and chain id, and ChainLens never asks you to switch networks. If any page claiming to be ChainLens asks for keys or signatures, close it.

## Deployment

GitHub Pages serves the `gh-pages` branch. Pushing to `main` runs
`.github/workflows/deploy-pages.yml`, which tests, builds, and publishes
`dist/` to `gh-pages`. That branch is generated output; do not edit it by
hand, and do not switch Pages to the Actions source, the workflow already
publishes the branch Pages is configured to serve.

## Roadmap

More networks behind the same snapshot model, longer activity history with an indexer API, address labels from public sources, and exportable snapshot reports. Each step keeps the read-only boundary.

## Learning notes

[docs/LEARNING.md](docs/LEARNING.md) maps the code to the underlying concepts: accounts, ABI encoding, event logs, chain IDs, gas, and RPC fallbacks, with five small exercises that start from this codebase.

## About the builder

Built by Ryan Ahmad Nuriana, full-stack and AI automation engineer. ChainLens is proof of web3 front-end and data work: wallet handling, JSON-RPC, ERC-20 and event decoding, and honest product copy around a safety boundary. It does not claim Solidity, protocol, or web3 client experience.

## License

MIT. See [LICENSE](LICENSE).
