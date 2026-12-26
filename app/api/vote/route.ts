import { NextRequest, NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import { rpc } from '@/lib/chain';
import { CA } from '@/lib/site';
import { VOTES, MEMO_PROGRAM, CHOICES, readVoteMemo, type Choice } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Who signed a ballot. A confirmed transaction never changes, so this is read once and kept.
// The memo program only runs when the wallet it names has signed, and the fee payer is that wallet.
async function signerOf(sig: string): Promise<{ who: string; m: Choice } | null> {
  const tx = await rpc<any>('getTransaction', [sig, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }]);
  if (!tx) throw new Error('transaction not found');
  if (tx.meta?.err) return null;
  const k = tx.transaction.message.accountKeys?.[0];
  if (!k?.signer) return null;
  for (const ix of tx.transaction.message.instructions) {
    if (ix.programId === MEMO_PROGRAM && typeof ix.parsed === 'string') { const m = readVoteMemo(ix.parsed); if (m) return { who: k.pubkey, m }; }
  }
  return null;
}
const signerKept = (sig: string) => unstable_cache(async () => ({ v: await signerOf(sig) }), ['farwel-ballot-1', sig], { revalidate: false })().then((x) => x.v);

// what a wallet holds of the token right now, in whole tokens
async function balanceOf(who: string): Promise<number> {
  const r = await rpc<any>('getTokenAccountsByOwner', [who, { mint: CA }, { encoding: 'jsonParsed', commitment: 'confirmed' }]);
  let n = 0;
  for (const a of r?.value ?? []) n += Number(a.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0);
  return n;
}

async function pool<T, R>(items: T[], n: number, f: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k]); } }));
  return out;
}

type Count = { weight: Record<Choice, number>; total: number; ballots: Record<string, { m: Choice; sig: string }>; slot: number | null };
let held: { at: number; c: Count } | null = null;

async function count(): Promise<Count> {
  if (held && Date.now() - held.at < 30000) return held.c;
  const raw = await rpc<any[]>('getSignaturesForAddress', [VOTES, { limit: 600 }]);
  // newest first: the first ballot met for a wallet is the one that counts
  const sigs = (raw ?? []).filter((x) => !x.err && typeof x.memo === 'string' && readVoteMemo(x.memo)).map((x) => x.signature as string);
  const read = await pool(sigs, 4, (s) => signerKept(s).catch(() => null));
  const ballots: Count['ballots'] = {};
  read.forEach((b, i) => { if (b && !ballots[b.who]) ballots[b.who] = { m: b.m, sig: sigs[i] }; });
  const voters = Object.keys(ballots);
  const bal = await pool(voters, 4, (w) => balanceOf(w).catch(() => 0));
  const weight = Object.fromEntries(CHOICES.map((c) => [c, 0])) as Record<Choice, number>;
  voters.forEach((w, i) => { weight[ballots[w].m] += bal[i]; });
  const c: Count = { weight, total: CHOICES.reduce((a, k) => a + weight[k], 0), ballots, slot: raw?.[0]?.slot ?? null };
  held = { at: Date.now(), c };
  return c;
}

export async function GET(req: NextRequest) {
  const w = req.nextUrl.searchParams.get('w');
  const who = w && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(w) ? w : null;
  try {
    const [c, mine] = await Promise.all([count(), who ? balanceOf(who).catch(() => null) : null]);
    return NextResponse.json({ weight: c.weight, total: c.total, you: who ? { weight: mine, ballot: c.ballots[who] ?? null } : null });
  } catch (e) {
    if (held) return NextResponse.json({ weight: held.c.weight, total: held.c.total, you: null });
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
