import { useEffect, useRef, useState } from 'react';
import { formatPercent, formatUnits, formatUsd, shortAddress } from '../domain/format';
import { portfolioTotals, sortTokens } from '../domain/portfolio';
import { buildInsights } from '../domain/summary';
import type { Snapshot } from '../domain/types';

function copyText(text: string): Promise<boolean> {
  return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
}

export function Results({ snapshot, shareUrl }: { snapshot: Snapshot; shareUrl: string }) {
  const s = snapshot;
  const totals = portfolioTotals(s);
  const allInsights = buildInsights(s);
  // Stablecoin share and gas readiness already have metric blocks above the
  // list; repeating them as insights reads as duplication.
  const insights = allInsights.filter(
    (i) => i.title !== 'Stablecoin concentration' && i.title !== 'Gas ready' && i.title !== 'Low gas balance',
  );
  const gasInsight = allInsights.find((i) => i.title === 'Gas ready' || i.title === 'Low gas balance');
  const [stickyVisible, setStickyVisible] = useState(false);
  const headRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = headRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setStickyVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { rootMargin: '-64px 0px 0px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const [sortBy, setSortBy] = useState<'value' | 'name'>('value');
  const [copied, setCopied] = useState<string | null>(null);
  const visibleTokens = sortTokens(s.tokens.filter((t) => t.raw > 0n), sortBy);
  const detected = s.tokens.filter((t) => t.raw > 0n).length;
  const latestTransfer = s.transfers[0];

  const flash = (key: string) => {
    setCopied(key);
    window.setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
  };

  const copySummary = async () => {
    const top = visibleTokens.slice(0, 3)
      .map((t) => `${t.token.symbol} ${formatUnits(t.raw, t.token.decimals)}`)
      .join(', ');
    const lines = [
      `ChainLens snapshot: ${shortAddress(s.address)} on ${s.chain.name}`,
      totals.partial
        ? `Priced value (partial): ${formatUsd(totals.pricedValueUsd)}`
        : `Priced value: ${formatUsd(totals.pricedValueUsd)}`,
      `Native: ${formatUnits(s.nativeRaw, 18)} ${s.chain.nativeSymbol}`,
      top ? `Top tokens: ${top}` : 'Top tokens: none detected',
      insights[0] ? `Top insight: ${insights[0].title}. ${insights[0].evidence}` : '',
      shareUrl,
    ].filter(Boolean);
    if (await copyText(lines.join('\n'))) flash('summary');
  };

  return (
    <div className="results">
      <div className="results-head" ref={headRef}>
        <div className="results-identity">
          <span className="dot" style={{ background: s.chain.colorVar }} aria-hidden="true" />
          <span className="mono results-address" title={s.address}>{shortAddress(s.address)}</span>
          <span className="results-network">{s.chain.name}</span>
          <span className="chip">{s.isContract ? 'Contract' : s.isDelegatedEoa ? 'EOA (delegated)' : 'EOA'}</span>
          <button type="button" className="icon-btn" aria-label="Copy full address"
            onClick={async () => { if (await copyText(s.address)) flash('address'); }}>
            {copied === 'address' ? '✓' : '⧉'}
          </button>
        </div>
        <div className="results-actions">
          <button type="button" className="btn btn-outline btn-small"
            onClick={async () => { if (await copyText(shareUrl)) flash('link'); }}>
            {copied === 'link' ? 'Link copied' : 'Share snapshot'}
          </button>
          <button type="button" className="btn btn-outline btn-small" onClick={copySummary}>
            {copied === 'summary' ? 'Summary copied' : 'Copy summary'}
          </button>
        </div>
      </div>

      <div className="results-grid">
        <div className="results-main">
          <div className="kpi-grid">
            <article className="kpi kpi-accent">
              <p className="kpi-label">Total value{totals.partial ? ' (partial)' : ''}</p>
              <p className="kpi-value mono">
                {s.prices ? formatUsd(totals.pricedValueUsd) : '—'}
              </p>
              <p className="kpi-sub">
                {s.prices
                  ? `Estimated from ${totals.pricedCount} priced holding${totals.pricedCount === 1 ? '' : 's'}`
                  : 'Price unavailable right now'}
              </p>
            </article>
            <article className="kpi">
              <p className="kpi-label">Native balance</p>
              <p className="kpi-value mono">{formatUnits(s.nativeRaw, 18)}</p>
              <p className="kpi-sub">{s.chain.nativeSymbol} on {s.chain.name}</p>
            </article>
            <article className="kpi">
              <p className="kpi-label">Tokens detected</p>
              <p className="kpi-value mono">{detected}</p>
              <p className="kpi-sub">
                of {s.tokens.length} curated checked{totals.unpricedCount > 0 ? `, ${totals.unpricedCount} without price` : ''}
              </p>
            </article>
            <article className="kpi">
              <p className="kpi-label">Latest activity</p>
              <p className="kpi-value mono">{s.txCount.toLocaleString('en-US')}</p>
              <p className="kpi-sub">
                outgoing tx (nonce), block <span className="mono">{s.latestBlock.toLocaleString('en-US')}</span>
                {latestTransfer ? <>, last transfer block <span className="mono">{latestTransfer.blockNumber.toLocaleString('en-US')}</span></> : ''}
              </p>
            </article>
          </div>

          {!s.prices && (
            <p className="price-note" role="status">
              Price unavailable right now. Balances are shown without a dollar estimate rather than a guessed one.
            </p>
          )}
          {s.prices && (
            <p className="price-note">
              USD values are estimates from {s.prices.source}, fetched{' '}
              {s.prices.fetchedAt.toLocaleTimeString('en-GB')} local time.
            </p>
          )}

          <section className="panel panel-portfolio" aria-labelledby="portfolio-title">
            <div className="panel-head">
              <div>
                <h2 id="portfolio-title">Portfolio</h2>
                <p className="panel-helper">Native balance and tokens found at this address on the selected network.</p>
              </div>
              <div className="segmented segmented-small" role="group" aria-label="Sort tokens">
                <button type="button" className={`segment${sortBy === 'value' ? ' segment-active' : ''}`}
                  onClick={() => setSortBy('value')}>Value</button>
                <button type="button" className={`segment${sortBy === 'name' ? ' segment-active' : ''}`}
                  onClick={() => setSortBy('name')}>Name</button>
              </div>
            </div>

            {visibleTokens.length === 0 && s.nativeRaw === 0n ? (
              <div className="empty-panel">
                <p>No tokens found at this address on this network. Try another network, the same address can be empty here and active elsewhere.</p>
              </div>
            ) : (
              <>
                <table className="portfolio-table">
                  <thead>
                    <tr>
                      <th scope="col">Token</th>
                      <th scope="col">Network</th>
                      <th scope="col" className="num">Balance</th>
                      <th scope="col" className="num col-price">Price</th>
                      <th scope="col" className="num">Value</th>
                      <th scope="col">Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <span className="token-cell">
                          <TokenIcon symbol={s.chain.nativeSymbol} />
                          <span>
                            <span className="token-symbol">{s.chain.nativeSymbol}</span>
                            <span className="token-name">Native token</span>
                          </span>
                        </span>
                      </td>
                      <td><span className="dot" style={{ background: s.chain.colorVar }} aria-hidden="true" /> {s.chain.name}</td>
                      <td className="num mono">{formatUnits(s.nativeRaw, 18)}</td>
                      <td className="num mono col-price">{s.nativePriceUsd !== null ? formatUsd(s.nativePriceUsd) : '—'}</td>
                      <td className="num mono strong">{s.nativeValueUsd !== null ? formatUsd(s.nativeValueUsd) : '—'}</td>
                      <td>
                        <ShareBar share={totals.pricedValueUsd > 0 && s.nativeValueUsd !== null
                          ? (s.nativeValueUsd / totals.pricedValueUsd) * 100 : null} />
                      </td>
                    </tr>
                    {visibleTokens.map((t) => (
                      <tr key={t.token.address}>
                        <td>
                          <span className="token-cell">
                            <TokenIcon symbol={t.token.symbol} />
                            <span>
                              <span className="token-symbol">{t.token.symbol}</span>
                              <span className="token-name">{t.token.name}</span>
                              <button type="button" className="contract-addr mono"
                                title="Copy contract address"
                                onClick={async () => { if (await copyText(t.token.address)) flash(t.token.address); }}>
                                {copied === t.token.address ? 'Copied' : shortAddress(t.token.address)}
                              </button>
                            </span>
                          </span>
                        </td>
                        <td><span className="dot" style={{ background: s.chain.colorVar }} aria-hidden="true" /> {s.chain.name}</td>
                        <td className="num mono">{formatUnits(t.raw, t.token.decimals)}</td>
                        <td className="num mono col-price">{t.priceUsd !== null ? formatUsd(t.priceUsd) : '—'}</td>
                        <td className="num mono strong">{t.valueUsd !== null ? formatUsd(t.valueUsd) : '—'}</td>
                        <td>
                          <ShareBar share={totals.pricedValueUsd > 0 && t.valueUsd !== null
                            ? (t.valueUsd / totals.pricedValueUsd) * 100 : null} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="portfolio-cards">
                  <article className="token-card">
                    <div className="token-card-top">
                      <span className="token-cell">
                        <TokenIcon symbol={s.chain.nativeSymbol} />
                        <span className="token-symbol">{s.chain.nativeSymbol}</span>
                      </span>
                      <span className="mono strong">{s.nativeValueUsd !== null ? formatUsd(s.nativeValueUsd) : '—'}</span>
                    </div>
                    <p className="token-card-sub mono">
                      {formatUnits(s.nativeRaw, 18)} {s.chain.nativeSymbol} · {s.chain.name}
                    </p>
                    <ShareBar wide share={totals.pricedValueUsd > 0 && s.nativeValueUsd !== null
                      ? (s.nativeValueUsd / totals.pricedValueUsd) * 100 : null} />
                  </article>
                  {visibleTokens.map((t) => (
                    <article className="token-card" key={t.token.address}>
                      <div className="token-card-top">
                        <span className="token-cell">
                          <TokenIcon symbol={t.token.symbol} />
                          <span className="token-symbol">{t.token.symbol}</span>
                        </span>
                        <span className="mono strong">{t.valueUsd !== null ? formatUsd(t.valueUsd) : '—'}</span>
                      </div>
                      <p className="token-card-sub mono">
                        {formatUnits(t.raw, t.token.decimals)} {t.token.symbol} · {s.chain.name}
                      </p>
                      <ShareBar wide share={totals.pricedValueUsd > 0 && t.valueUsd !== null
                        ? (t.valueUsd / totals.pricedValueUsd) * 100 : null} />
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="panel panel-activity" aria-labelledby="activity-title">
            <div className="panel-head">
              <div>
                <h2 id="activity-title">Recent activity</h2>
                <p className="panel-helper">
                  Latest transfers in and out, newest first. Curated tokens, last{' '}
                  {s.scannedBlocks.toLocaleString('en-US')} blocks scanned.
                </p>
              </div>
            </div>
            {s.transfers.length === 0 ? (
              <div className="empty-panel"><p>No recent transfers found in the scanned block range.</p></div>
            ) : (
              <ul className="transfer-list">
                {s.transfers.map((t) => (
                  <li key={`${t.hash}-${t.blockNumber}-${t.counterparty}-${t.amount}`}>
                    <a className="transfer-row" href={`${s.chain.explorerTxUrl}${t.hash}`}
                      target="_blank" rel="noreferrer">
                      <span className={`transfer-dir transfer-${t.direction}`} aria-hidden="true">
                        {t.direction === 'in' ? '↙' : '↗'}
                      </span>
                      <span className="transfer-main">
                        <span className="mono">{shortAddress(t.counterparty)}</span>
                        <span className="transfer-meta">
                          {t.direction === 'in' ? 'From' : 'To'} · {s.chain.name} · block{' '}
                          <span className="mono">{t.blockNumber.toLocaleString('en-US')}</span>
                        </span>
                      </span>
                      <span className={`mono transfer-amount transfer-amount-${t.direction}`}>
                        {t.direction === 'in' ? '+' : '−'}{t.amount} {t.symbol}
                      </span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="insight-rail" aria-labelledby="insight-title">
          <div className="insight-head">
            <h2 id="insight-title">Risk notes</h2>
            <span className="chip chip-dark">Rule-based</span>
          </div>
          <p className="insight-helper">
            Rule-based observations from public data. Informational only, not investment advice.
          </p>

          <div className="insight-metric">
            <p className="insight-metric-label">Stablecoin concentration</p>
            <p className="insight-metric-value mono">{formatPercent(totals.stablecoinSharePercent)}</p>
            <p className="insight-metric-sub">
              {!s.prices
                ? 'Price unavailable, so concentration cannot be computed.'
                : totals.stablecoinValueUsd > 0
                  ? `${formatUsd(totals.stablecoinValueUsd)} of priced value in stablecoins.`
                  : 'No stablecoin balance detected in the curated list.'}
            </p>
          </div>
          <div className="insight-metric">
            <p className="insight-metric-label">Gas readiness</p>
            <p className="insight-metric-value mono">
              {formatUnits(s.nativeRaw, 18)} {s.chain.nativeSymbol}
            </p>
            <p className="insight-metric-sub">
              {gasInsight ? `${gasInsight.title}. ` : ''}
              Gas price <span className="mono">{formatUnits(s.gasPriceWei, 9, 3)} gwei</span> at block{' '}
              <span className="mono">{s.latestBlock.toLocaleString('en-US')}</span>.
              Rule: native balance versus 210,000 gas.
            </p>
          </div>

          <ul className="insight-list">
            {insights.map((insight) => (
              <li key={insight.title}>
                <span className="insight-mark" aria-hidden="true" />
                <div>
                  <p className="insight-title">{insight.title}</p>
                  <p className="insight-evidence">{insight.evidence}</p>
                  <p className="insight-threshold">{insight.threshold}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="insight-foot">
            Insights are computed locally from the data on this page. Not financial advice.
          </p>
        </aside>
      </div>

      <div className={`sticky-share${stickyVisible ? ' sticky-share-visible' : ''}`} aria-hidden={!stickyVisible}>
        <button type="button" className="btn btn-analyze sticky-btn"
          onClick={async () => { if (await copyText(shareUrl)) flash('link'); }}>
          {copied === 'link' ? 'Link copied' : 'Share snapshot'}
        </button>
        <a className="btn btn-outline sticky-btn" href="#top">Analyze another address</a>
      </div>
    </div>
  );
}

function ShareBar({ share, wide = false }: { share: number | null; wide?: boolean }) {
  return (
    <span className={`share-cell${wide ? ' share-cell-wide' : ''}`}>
      <span className="share-bar" aria-hidden="true">
        <span className="share-fill" style={{ width: `${Math.min(100, Math.max(0, share ?? 0))}%` }} />
      </span>
      <span className="mono share-pct">{formatPercent(share)}</span>
    </span>
  );
}

const TOKEN_GLYPHS: Record<string, string> = {
  ETH: 'Ξ', WETH: 'W', USDT: '₮', USDC: '$', POL: 'P', MATIC: 'M',
};

function TokenIcon({ symbol }: { symbol: string }) {
  const variant = symbol === 'USDT' ? ' token-icon-usdt'
    : symbol === 'USDC' ? ' token-icon-usdc'
    : symbol === 'WETH' ? ' token-icon-weth' : '';
  return (
    <span className={`token-icon${variant}`} aria-hidden="true">
      {TOKEN_GLYPHS[symbol] ?? symbol.slice(0, 1)}
    </span>
  );
}
