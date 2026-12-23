import { useCallback, useEffect, useRef, useState } from 'react';
import { chainById, type NetworkId } from './domain/chains';
import { isEvmAddress } from './domain/format';
import type { Snapshot } from './domain/types';
import { fetchSnapshot } from './services/snapshot';
import { connectWallet } from './services/wallet';
import { Header } from './components/Header';
import { InputBand } from './components/InputBand';
import { Results } from './components/Results';

// Public demo address (vitalik.eth), labeled as demo in the UI.
const DEMO_ADDRESS = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

type Status = 'idle' | 'loading' | 'done' | 'error';

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const [address, setAddress] = useState(params.get('address') ?? '');
  const [network, setNetwork] = useState<NetworkId>(chainById(params.get('network')).id);
  const [status, setStatus] = useState<Status>('idle');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [connected, setConnected] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const requestId = useRef(0);

  const shareUrl = `${window.location.origin}${window.location.pathname}?address=${encodeURIComponent(address.trim())}&network=${network}`;

  const analyze = useCallback(async (addr: string, net: NetworkId, demo = false) => {
    const trimmed = addr.trim();
    if (!isEvmAddress(trimmed)) {
      setAddressError('That does not look like an EVM address. Check for 42 characters starting with 0x, then try again.');
      setStatus('idle');
      return;
    }
    setAddressError(null);
    setIsDemo(demo);
    setStatus('loading');
    const id = ++requestId.current;
    const url = new URL(window.location.href);
    url.searchParams.set('address', trimmed);
    url.searchParams.set('network', net);
    window.history.replaceState(null, '', url);
    try {
      const snap = await fetchSnapshot(chainById(net), trimmed);
      if (requestId.current !== id) return;
      setSnapshot(snap);
      setStatus('done');
    } catch {
      if (requestId.current !== id) return;
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    const initial = params.get('address');
    if (initial && isEvmAddress(initial)) {
      void analyze(initial, chainById(params.get('network')).id);
    }
    // Run once on load for shareable links.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onConnect = async () => {
    const result = await connectWallet();
    if (!result.ok) {
      setNotice(result.reason === 'no-wallet'
        ? 'Wallet browser not found. Paste an address instead, still read-only.'
        : 'Wallet connection was declined. Paste an address instead, still read-only.');
      return;
    }
    setConnected(result.address);
    setAddress(result.address);
    const chain = chainById(network);
    setNotice(result.walletChainId !== chain.chainId
      ? `Wallet is on chain ${result.walletChainId}. ChainLens still reads ${chain.name} through public RPC and will not ask you to switch.`
      : null);
    void analyze(result.address, network);
  };

  return (
    <div id="top" className={status === 'done' ? 'page page-has-results' : 'page'}>
      <Header
        connectedAddress={connected}
        onConnect={onConnect}
        onDisconnect={() => setConnected(null)}
      />
      <main className="container">
        <InputBand
          address={address}
          network={network}
          loading={status === 'loading'}
          addressError={addressError}
          notice={notice}
          onAddressChange={(v) => { setAddress(v); setAddressError(null); }}
          onNetworkChange={(n) => {
            setNetwork(n);
            if (status === 'done' && isEvmAddress(address)) void analyze(address, n, isDemo);
          }}
          onAnalyze={() => void analyze(address, network)}
          onDemo={() => { setAddress(DEMO_ADDRESS); void analyze(DEMO_ADDRESS, network, true); }}
        />

        <div aria-live="polite">
          {status === 'loading' && (
            <section className="loading-state" aria-label="Loading">
              <p className="loading-line">
                <span className="pulse-dot" aria-hidden="true" />
                Reading the chain. Fetching balances, tokens, and recent transfers on {chainById(network).name}.
              </p>
              <div className="skeleton-grid" aria-hidden="true">
                <div className="skeleton skeleton-kpi" />
                <div className="skeleton skeleton-kpi" />
                <div className="skeleton skeleton-kpi" />
                <div className="skeleton skeleton-kpi" />
                <div className="skeleton skeleton-panel" />
                <div className="skeleton skeleton-rail" />
              </div>
            </section>
          )}

          {status === 'error' && (
            <section className="error-panel" role="alert">
              <h2>The public RPC did not answer</h2>
              <p>The address may be fine, the endpoint is not. {chainById(network).name} could not be read from its public RPC endpoints just now.</p>
              <div className="error-actions">
                <button type="button" className="btn btn-analyze" onClick={() => void analyze(address, network, isDemo)}>
                  Retry
                </button>
                <button type="button" className="btn btn-ghost"
                  onClick={() => { setAddress(DEMO_ADDRESS); void analyze(DEMO_ADDRESS, network, true); }}>
                  Demo address
                </button>
              </div>
            </section>
          )}
        </div>

        {status === 'idle' && !snapshot && (
          <section className="empty-cards" aria-label="About ChainLens">
            <article>
              <h2>Read-only</h2>
              <p>Public address in, readable snapshot out. No seed phrase, no signature, no transaction, ever.</p>
            </article>
            <article>
              <h2>4 networks</h2>
              <p>Ethereum, Base, Arbitrum, and Polygon through public JSON-RPC endpoints with fallbacks.</p>
            </article>
            <article>
              <h2>Local insights</h2>
              <p>Stablecoin concentration, gas readiness, and risk notes are deterministic rules with visible thresholds.</p>
            </article>
            <p className="demo-hint">No address handy? Load the demo address and see a full snapshot.</p>
          </section>
        )}

        {status === 'done' && snapshot && (
          <>
            {isDemo && <p className="demo-banner">Demo address: a public address shown as an example, not your data.</p>}
            <Results snapshot={snapshot} shareUrl={shareUrl} />
          </>
        )}

        <section className="info-sections">
          <article id="how-it-works">
            <h2>How it works</h2>
            <p>
              The browser talks directly to public JSON-RPC endpoints. Balances come from
              eth_getBalance and ERC-20 eth_call reads. Activity comes from eth_getLogs Transfer
              events over a bounded recent block range. Summaries are deterministic rules over that
              public data, not a model.
            </p>
          </article>
          <article id="security">
            <h2>Security</h2>
            <p>
              Read-only by design. ChainLens never asks for a seed phrase or private key, never
              requests a signature, and cannot send transactions. Wallet connection, when used,
              reads only your account address and chain. Insights are rule-based summaries of
              public on-chain data, provided for information only. They are not investment advice,
              not an audit, and not a safety guarantee for any token or address.
            </p>
          </article>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>ChainLens, read-only EVM wallet intelligence.</span>
          <span>Public RPC data. Not investment advice.</span>
          <span>
            <a href="#how-it-works">How it works</a> · <a href="#security">Security</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
