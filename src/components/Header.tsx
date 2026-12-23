import { shortAddress } from '../domain/format';

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="13" fill="#14181A" />
      <path d="M16 3a13 13 0 0 1 11 7.5L16 16z" fill="#B8E62E" />
      <circle cx="16" cy="16" r="4" fill="#F4F1EA" />
    </svg>
  );
}

interface Props {
  connectedAddress: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
}

export function Header({ connectedAddress, onConnect, onDisconnect }: Props) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <a className="brand" href="./" aria-label="ChainLens home">
          <LogoMark />
          <span className="wordmark"><strong>Chain</strong>Lens</span>
          <span className="chip chip-readonly">READ-ONLY</span>
        </a>
        <nav className="header-nav" aria-label="Page">
          <a href="#how-it-works">How it works</a>
          <a href="#security">Security</a>
        </nav>
        {connectedAddress ? (
          <span className="connected-chip">
            <span className="dot dot-teal" aria-hidden="true" />
            <span className="mono">{shortAddress(connectedAddress)}</span>
            <button type="button" className="icon-btn" onClick={onDisconnect} aria-label="Disconnect wallet view">
              ×
            </button>
          </span>
        ) : (
          <button type="button" className="btn btn-outline btn-connect" onClick={onConnect}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18" />
            </svg>
            <span className="connect-label-full">Connect wallet, read-only</span>
            <span className="connect-label-short">Connect</span>
          </button>
        )}
      </div>
    </header>
  );
}
