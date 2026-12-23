// Captures QA screenshots against a running preview server.
// Usage: node scripts/screenshots.mjs http://localhost:4173
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://localhost:4173';
const exe = process.env.CHROME_PATH
  ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1148/chrome-linux/chrome`;
const DEMO = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });

// Some sandboxes block browser egress through an authenticated proxy while
// Node can reach the same public endpoints. Forward only the app's public
// RPC and price requests through Node so screenshots show real live data.
// This is a QA harness concern only; the app itself talks to RPC directly.
async function forwardPublicRequests(page) {
  await page.route(/publicnode\.com|cloudflare-eth\.com|rpc\.ankr\.com|base\.org|arbitrum\.io|polygon-rpc\.com|coins\.llama\.fi/, async (route) => {
    const req = route.request();
    try {
      const res = await fetch(req.url(), {
        method: req.method(),
        headers: { 'content-type': 'application/json' },
        body: req.method() === 'POST' ? req.postData() : undefined,
      });
      const body = await res.text();
      await route.fulfill({
        status: res.status,
        contentType: res.headers.get('content-type') ?? 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body,
      });
    } catch {
      await route.abort('connectionfailed');
    }
  });
}

async function shot(name, width, height, url, waitFor) {
  const page = await browser.newPage({ viewport: { width, height } });
  await forwardPublicRequests(page);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  if (waitFor) await page.waitForSelector(waitFor, { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(600);
  const fonts = await page.evaluate(async () => {
    await document.fonts.load('700 16px Sora', 'ChainLens');
    await document.fonts.load('500 16px "IBM Plex Mono"', '0x1234');
    return {
    sora: document.fonts.check('700 16px Sora', 'ChainLens'),
    mono: document.fonts.check('500 16px "IBM Plex Mono"', '0x1234'),
    overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
  await page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: name.includes('full') });
  console.log(name, JSON.stringify(fonts));
  await page.close();
}

const demoUrl = `${base}/?address=${DEMO}&network=ethereum`;
await shot('desktop-empty', 1440, 900, `${base}/`);
await shot('desktop-result-full', 1440, 900, demoUrl, '.results');
await shot('tablet-834-result-full', 834, 1112, demoUrl, '.results');
await shot('tablet-1024-result-full', 1024, 768, demoUrl, '.results');
await shot('mobile-empty', 390, 844, `${base}/`);
await shot('mobile-result-full', 390, 844, demoUrl, '.results');

// Invalid address state
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${base}/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  await page.fill('#wallet-address', '0x123');
  await page.click('.btn-analyze');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/screenshots/mobile-invalid.png' });
  console.log('mobile-invalid done');
  await page.close();
}

// Extra QA states: loading, RPC error, partial prices, sticky share after scroll.
async function stateShot(name, width, height, setup, act) {
  const page = await browser.newPage({ viewport: { width, height } });
  await setup(page);
  await page.goto(demoUrl, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  if (act) await act(page);
  await page.waitForTimeout(500);
  const metrics = await page.evaluate(async () => {
    await document.fonts.load('700 16px Sora', 'ChainLens');
    await document.fonts.load('500 16px "IBM Plex Mono"', '0x1234');
    const sticky = document.querySelector('.sticky-share');
    const trust = document.querySelector('.trust-line');
    const sr = sticky?.getBoundingClientRect();
    const tr = trust?.getBoundingClientRect();
    return {
      overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      stickyVisible: sticky?.classList.contains('sticky-share-visible') ?? null,
      stickyOverlapsTrust: Boolean(sr && tr && sr.top < tr.bottom && sr.bottom > tr.top),
      sora: document.fonts.check('700 16px Sora', 'ChainLens'),
      mono: document.fonts.check('500 16px "IBM Plex Mono"', '0x1234'),
    };
  });
  await page.screenshot({ path: `docs/screenshots/${name}.png` });
  console.log(name, JSON.stringify(metrics));
  await page.close();
}

const rpcPattern = /publicnode\.com|cloudflare-eth\.com|rpc\.ankr\.com|base\.org|arbitrum\.io|polygon-rpc\.com/;
await stateShot('desktop-loading', 1440, 900, async (page) => {
  await page.route(rpcPattern, async (route) => {
    await new Promise((r) => setTimeout(r, 8000));
    await route.abort('timedout').catch(() => {});
  });
}, async (page) => { await page.waitForSelector('.loading-state', { timeout: 10000 }).catch(() => {}); });

await stateShot('desktop-error', 1440, 900, async (page) => {
  await page.route(rpcPattern, (route) => route.abort('connectionfailed'));
}, async (page) => { await page.waitForSelector('.error-panel', { timeout: 45000 }).catch(() => {}); });

await stateShot('desktop-partial', 1440, 900, async (page) => {
  await forwardPublicRequests(page);
  await page.route(/coins\.llama\.fi/, (route) => route.abort('connectionfailed'));
}, async (page) => { await page.waitForSelector('.results', { timeout: 45000 }).catch(() => {}); });

await stateShot('mobile-result-viewport', 390, 844, forwardPublicRequests, async (page) => {
  await page.waitForSelector('.results', { timeout: 45000 }).catch(() => {});
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.results').offsetTop + 400));
  await page.waitForTimeout(600);
});

await browser.close();
