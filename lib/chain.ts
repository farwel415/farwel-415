// Server-side reader: plain JSON-RPC, no SDK.
import { unstable_cache } from 'next/cache';
import library from './library.json';
import manifest from './manifest.json';
import { MEMO_PROGRAM } from './format';

export const CLUSTER: string = library.cluster;
export const LIBRARY: string = process.env.FARWEL_LIBRARY ?? library.address;
// Several public nodes, tried in turn. The first keeps the full history; the others only help while they still hold it,
// so an empty answer from one node is never trusted until the others have been asked.
const RPCS: string[] = [
  ...(process.env.SOLANA_RPC ? [process.env.SOLANA_RPC] : []),
  ...(CLUSTER === 'devnet' ? ['https://api.devnet.solana.com'] : ['https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com']),
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ms: how long one node may take. History lists are slow on public nodes, so they are given more.
export async function rpc<T = any>(method: string, params: unknown[], ms = 4000): Promise<T> {
  let last = '';
  let empty: { v: T } | null = null;
  const asked = new Set<string>();
  const t0 = Date.now();
  // never longer than about twelve seconds in all, so a route always answers inside its own limit
  for (let a = 0; a < 7 && Date.now() - t0 < Math.max(9000, ms + 2500); a++) {
    const RPC = RPCS[a % RPCS.length];
    try {
      const r = await fetch(RPC, {
        signal: AbortSignal.timeout(ms),
        method: 'POST', headers: { 'content-type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      });
      if (!r.ok) { last = String(r.status); await sleep(r.status === 429 ? 500 * (a + 1) : 250 * (a + 1)); continue; }
      const j = await r.json();
      if (j.error) throw new Error(j.error.message ?? 'rpc error');
      const none = j.result == null || (Array.isArray(j.result) && !j.result.length);
      if (!none) return j.result as T;
      empty = { v: j.result as T }; asked.add(RPC);
      if (asked.size === RPCS.length) return empty.v;
    } catch (e) { last = (e as Error).message; await sleep(200 * (a + 1)); }
  }
  if (empty && asked.has(RPCS[0])) return empty.v;
  throw new Error('rpc ' + method + ': ' + last);
}

// m: the record's text, which the node returns with the list itself
export type Sig = { s: string; slot: number; t: number | null; m?: string };

let sigCache: { at: number; list: Sig[] } | null = null;

// every successful transaction that touches the library address, oldest first
async function freshSignatures(): Promise<Sig[]> {
  const out: Sig[] = [];
  let before: string | undefined;
  for (let page = 0; page < 60; page++) {
    const r = await rpc<any[]>('getSignaturesForAddress', [LIBRARY, { limit: 1000, before, commitment: 'confirmed' }], 8000);
    for (const x of r) if (!x.err) out.push({ s: x.signature, slot: x.slot, t: x.blockTime ?? null, ...(typeof x.memo === 'string' ? { m: x.memo.replace(/^\[\d+\] /, '') } : {}) });
    if (r.length < 1000) break;
    before = r[r.length - 1].signature;
  }
  out.reverse();
  return out;
}

// A complete list is kept for ten minutes across every server instance; a short one is never kept.
const keptSignatures = unstable_cache(async () => {
  const l = await freshSignatures();
  if (l.length < manifest.memos) throw new Error('short');
  return l;
}, ['farwel-sigs-3', LIBRARY], { revalidate: 600 });

export async function signatures(): Promise<Sig[]> {
  if (sigCache && Date.now() - sigCache.at < 20000 && sigCache.list.length) return sigCache.list;
  let list: Sig[];
  try { list = await keptSignatures(); } catch { list = await freshSignatures(); }
  sigCache = { at: Date.now(), list };
  return list;
}

// the memo of one transaction, only if the library key itself signed and paid for it
export async function memoOf(sig: string): Promise<string | null> {
  const tx = await rpc<any>('getTransaction', [sig, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }]);
  if (!tx) throw new Error('transaction not found');
  if (tx.meta?.err) return null;
  const keys = tx.transaction.message.accountKeys;
  if (!keys?.[0] || keys[0].pubkey !== LIBRARY || !keys[0].signer) return null;
  for (const ix of tx.transaction.message.instructions) {
    if (ix.programId === MEMO_PROGRAM && typeof ix.parsed === 'string') return ix.parsed;
  }
  return null;
}

export async function blockAt(slot: number): Promise<{ slot: number; blockhash: string } | null> {
  for (let s = slot; s > slot - 8; s--) {
    try {
      const b = await rpc<any>('getBlock', [s, { transactionDetails: 'none', rewards: false, maxSupportedTransactionVersion: 0, commitment: 'finalized' }]);
      if (b?.blockhash) return { slot: s, blockhash: b.blockhash };
    } catch { /* skipped slot, try the one before */ }
  }
  return null;
}

// A confirmed transaction never changes, so a memo that was read once is kept for good and shared by every instance.
// A failed read throws and is therefore never kept.
export function memoKept(sig: string): Promise<string | null> {
  return unstable_cache(async () => ({ m: await memoOf(sig) }), ['farwel-memo-2', sig], { revalidate: false })().then((x) => x.m);
}

// ---- one kept line, by the signature of the transaction that carries it ----
import { LINES, readLineMemo, type Line } from './format';

export { OFF } from './format';
import { OFF } from './format';

export type KeptLine = { line: Line; o: string; sig: string; at: number | null; by: string };

// null when the transaction is not a kept line; throws when the node does not know it yet
async function lineOf(sig: string): Promise<KeptLine | null> {
  const tx = await rpc<any>('getTransaction', [sig, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }]);
  if (!tx) throw new Error('transaction not found');
  if (tx.meta?.err) return null;
  const keys: any[] = tx.transaction.message.accountKeys ?? [];
  if (!keys[0]?.signer || !keys.some((k) => k.pubkey === LINES)) return null;
  for (const ix of tx.transaction.message.instructions) {
    if (ix.programId !== MEMO_PROGRAM || typeof ix.parsed !== 'string') continue;
    const r = readLineMemo(ix.parsed);
    // a line cannot be seeded by a block newer than the one that carries it
    if (r && r.line.slot <= tx.slot && !OFF.test(r.line.q)) return { ...r, sig, at: tx.blockTime ?? null, by: keys[0].pubkey };
  }
  return null;
}
export function lineKept(sig: string): Promise<KeptLine | null> {
  return unstable_cache(async () => ({ v: await lineOf(sig) }), ['farwel-line-1', sig], { revalidate: false })().then((x) => x.v);
}

// The list of records at a keyless address. The last good list is kept across every server instance,
// so a slow node shows a list a few minutes old instead of none.
export function recordsAt(addr: string, limit: number): Promise<any[]> {
  return unstable_cache(async () => {
    const r = await rpc<any[]>('getSignaturesForAddress', [addr, { limit }], 8000);
    return (r ?? []).filter((x) => !x.err && typeof x.memo === 'string').map((x) => ({ signature: x.signature, slot: x.slot, blockTime: x.blockTime ?? null, memo: x.memo }));
  }, ['farwel-records-1', addr, String(limit)], { revalidate: 30 })();
}
