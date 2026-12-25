// Keeps the example lines of lib/lines.json in the ledger, the same way the site does from a wallet.
//   node --experimental-strip-types scripts/line.mts --dry     simulate only
//   node --experimental-strip-types scripts/line.mts           send
import { readFileSync } from 'node:fs';
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js';
import { LINES, MEMO_PROGRAM, lineMemo, readLineMemo } from '../lib/format.ts';

const dry = process.argv.includes('--dry');
const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync('keys/library-mainnet-beta.json', 'utf8'))));
const conn = new Connection(process.env.SOLANA_RPC ?? 'https://api.mainnet-beta.solana.com', 'confirmed');
const lines = JSON.parse(readFileSync('lib/lines.json', 'utf8'));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const kept = new Set<string>();
for (const x of await conn.getSignaturesForAddress(new PublicKey(LINES), { limit: 1000 })) {
  const r = x.memo && !x.err ? readLineMemo(x.memo) : null;
  if (r) kept.add(r.o + ':' + r.line.slot);
}
console.log('already kept', kept.size);

for (const l of lines) {
  if (kept.has(l.o + ':' + l.slot)) continue;
  const memo = lineMemo(l, l.o);
  const bh = await conn.getLatestBlockhash('confirmed');
  const tx = new Transaction({ feePayer: kp.publicKey, blockhash: bh.blockhash, lastValidBlockHeight: bh.lastValidBlockHeight });
  tx.add(SystemProgram.transfer({ fromPubkey: kp.publicKey, toPubkey: new PublicKey(LINES), lamports: 0 }));
  tx.add(new TransactionInstruction({ programId: new PublicKey(MEMO_PROGRAM), keys: [{ pubkey: kp.publicKey, isSigner: true, isWritable: false }], data: Buffer.from(memo, 'utf8') }));
  tx.sign(kp);
  if (dry) {
    const sim = await conn.simulateTransaction(tx);
    console.log('simulated', l.q, sim.value.err ?? 'ok', sim.value.unitsConsumed);
    await sleep(1200);
    continue;
  }
  const raw = tx.serialize();
  const sig = await conn.sendRawTransaction(raw, { skipPreflight: false, maxRetries: 5 });
  let ok = false;
  for (let w = 0; w < 40 && !ok; w++) {
    await sleep(1500);
    const st = (await conn.getSignatureStatuses([sig])).value[0];
    if (st?.err) throw new Error('failed ' + JSON.stringify(st.err));
    ok = !!st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized');
  }
  console.log(ok ? 'kept' : 'not confirmed', l.q, sig);
}
