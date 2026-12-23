import { useRef } from 'react';
import { CHAINS, type NetworkId } from '../domain/chains';

interface Props {
  address: string;
  network: NetworkId;
  loading: boolean;
  addressError: string | null;
  notice: string | null;
  onAddressChange: (v: string) => void;
  onNetworkChange: (n: NetworkId) => void;
  onAnalyze: () => void;
  onDemo: () => void;
}

export function InputBand(p: Props) {
  const radioRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const onRadioKey = (e: React.KeyboardEvent, index: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    const next = (index + dir + CHAINS.length) % CHAINS.length;
    p.onNetworkChange(CHAINS[next].id);
    radioRefs.current[next]?.focus();
  };

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) p.onAddressChange(text.trim());
    } catch {
      // Clipboard permission denied; the input still works by typing.
    }
  };

  return (
    <section className="input-band" aria-label="Analyze a wallet">
      <h1>Read any EVM wallet in one screen.</h1>
      <p className="band-sub">
        ChainLens turns a public address on Ethereum, Base, Arbitrum, or Polygon into a readable
        snapshot of balances, activity, stablecoin concentration, gas readiness, and plain risk
        notes, without asking for keys, signatures, or transactions.
      </p>

      <div className="controls">
        <div className="field field-network">
          <span className="field-label" id="network-label">Network</span>
          <div className="segmented" role="radiogroup" aria-labelledby="network-label">
            {CHAINS.map((chain, i) => (
              <button
                key={chain.id}
                ref={(el) => { radioRefs.current[i] = el; }}
                type="button"
                role="radio"
                aria-checked={p.network === chain.id}
                tabIndex={p.network === chain.id ? 0 : -1}
                className={`segment${p.network === chain.id ? ' segment-active' : ''}`}
                onClick={() => p.onNetworkChange(chain.id)}
                onKeyDown={(e) => onRadioKey(e, i)}
              >
                <span className="dot" style={{ background: chain.colorVar }} aria-hidden="true" />
                {chain.name}
              </button>
            ))}
          </div>
        </div>

        <div className="field field-address">
          <label className="field-label" htmlFor="wallet-address">Wallet address</label>
          <div className={`address-input${p.addressError ? ' address-input-error' : ''}`}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
            </svg>
            <input
              id="wallet-address"
              className="mono"
              value={p.address}
              placeholder="0x... paste a public EVM address"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(p.addressError)}
              aria-describedby={p.addressError ? 'address-error' : undefined}
              onChange={(e) => p.onAddressChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') p.onAnalyze(); }}
            />
            <button type="button" className="icon-btn paste-btn" onClick={paste} aria-label="Paste address from clipboard">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="8" y="2" width="8" height="4" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              </svg>
            </button>
          </div>
          {p.addressError && (
            <p className="field-error" id="address-error" role="alert">{p.addressError}</p>
          )}
        </div>

        <div className="field field-actions">
          <span className="field-label" aria-hidden="true">&nbsp;</span>
          <div className="action-row">
            <button
              type="button" className="btn btn-analyze" onClick={p.onAnalyze}
              disabled={p.loading || p.address.trim() === ''}
            >
              {p.loading ? <><span className="spinner" aria-hidden="true" /> Analyzing</> : 'Analyze'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={p.onDemo} disabled={p.loading}>
              Demo address
            </button>
          </div>
        </div>
      </div>

      {p.notice && <p className="band-notice" role="status">{p.notice}</p>}

      <p className="trust-line">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z" /><path d="m9 12 2 2 4-4" />
        </svg>
        No seed phrase, signature, or transaction is ever requested.
        <span className="trust-sep" aria-hidden="true">·</span>
        Data is read from public RPC endpoints.
      </p>
    </section>
  );
}
