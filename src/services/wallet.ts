interface Eip1193Provider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
}

export type ConnectResult =
  | { ok: true; address: string; walletChainId: number }
  | { ok: false; reason: 'no-wallet' | 'rejected' };

// Read-only connect: account and chain only. Never requests a signature,
// never sends a transaction, never forces a chain switch.
export async function connectWallet(): Promise<ConnectResult> {
  const provider = (window as unknown as { ethereum?: Eip1193Provider }).ethereum;
  if (!provider) return { ok: false, reason: 'no-wallet' };
  try {
    const accounts = (await provider.request({ method: 'eth_requestAccounts' })) as string[];
    const chainHex = (await provider.request({ method: 'eth_chainId' })) as string;
    if (!accounts?.[0]) return { ok: false, reason: 'rejected' };
    return { ok: true, address: accounts[0], walletChainId: parseInt(chainHex, 16) };
  } catch {
    return { ok: false, reason: 'rejected' };
  }
}
