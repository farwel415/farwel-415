'use client';
import { LINES, MEMO_PROGRAM, lineMemo, type Line } from './format';

type Provider = { connect: () => Promise<unknown>; publicKey?: { toString(): string } | null; signAndSendTransaction: (tx: unknown) => Promise<{ signature: string } | string> };

export function wallet(): Provider | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.phantom?.solana ?? w.solflare ?? w.backpack ?? w.solana ?? null;
}

// Signs one transaction with the visitor's wallet: a transfer of nothing to the lines address, and the line as a memo.
// The only cost is the network fee.
export async function keepLine(line: Line, o: string): Promise<string> {
  const p = wallet();
  if (!p) throw new Error('nowallet');
  const c: any = await p.connect();
  const who = (p.publicKey ?? c?.publicKey)?.toString();
  if (!who) throw new Error('nokey');
  const [{ PublicKey, SystemProgram, Transaction, TransactionInstruction }, head] = await Promise.all([
    import('@solana/web3.js'),
    fetch('/api/slot').then((r) => r.json()),
  ]);
  if (!head.blockhash) throw new Error('nochain');
  const from = new PublicKey(who);
  const tx = new Transaction({ feePayer: from, recentBlockhash: head.blockhash });
  tx.add(SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(LINES), lamports: 0 }));
  tx.add(new TransactionInstruction({ programId: new PublicKey(MEMO_PROGRAM), keys: [{ pubkey: from, isSigner: true, isWritable: false }], data: new TextEncoder().encode(lineMemo(line, o)) as any }));
  const r = await p.signAndSendTransaction(tx);
  return typeof r === 'string' ? r : r.signature;
}
