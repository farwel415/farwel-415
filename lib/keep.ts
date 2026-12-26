'use client';
import { LINES, VOTES, MEMO_PROGRAM, lineMemo, voteMemo, type Line, type Choice } from './format';

type Provider = { connect: () => Promise<unknown>; publicKey?: { toString(): string } | null; signAndSendTransaction: (tx: unknown) => Promise<{ signature: string } | string> };

export function wallet(): Provider | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.phantom?.solana ?? w.solflare ?? w.backpack ?? w.solana ?? null;
}

// the address of the visitor's wallet, after they agree to show it
export async function connect(): Promise<string> {
  const p = wallet();
  if (!p) throw new Error('nowallet');
  const c: any = await p.connect();
  const who = (p.publicKey ?? c?.publicKey)?.toString();
  if (!who) throw new Error('nokey');
  return who;
}

// Signs one transaction with the visitor's wallet: a transfer of nothing to a keyless address, and a memo.
// The only cost is the network fee.
async function record(to: string, memo: string): Promise<{ sig: string; who: string }> {
  const who = await connect();
  const p = wallet()!;
  const [{ PublicKey, SystemProgram, Transaction, TransactionInstruction }, head] = await Promise.all([
    import('@solana/web3.js'),
    fetch('/api/slot').then((r) => r.json()),
  ]);
  if (!head.blockhash) throw new Error('nochain');
  const from = new PublicKey(who);
  const tx = new Transaction({ feePayer: from, recentBlockhash: head.blockhash });
  tx.add(SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(to), lamports: 0 }));
  tx.add(new TransactionInstruction({ programId: new PublicKey(MEMO_PROGRAM), keys: [{ pubkey: from, isSigner: true, isWritable: false }], data: new TextEncoder().encode(memo) as any }));
  const r = await p.signAndSendTransaction(tx);
  return { sig: typeof r === 'string' ? r : r.signature, who };
}

export const keepLine = (line: Line, o: string): Promise<string> => record(LINES, lineMemo(line, o)).then((r) => r.sig);
export const castVote = (m: Choice) => record(VOTES, voteMemo(m));
