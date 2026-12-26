// The holders' ballot, from a terminal.
//   node --experimental-strip-types scripts/ballot.mts count               add the ballots up again from the ledger
//   node --experimental-strip-types scripts/ballot.mts 15 --key my.json    cast a ballot with a keypair file (--dry to simulate)
import { readFileSync } from 'node:fs';
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js';
import { VOTES, MEMO_PROGRAM, CHOICES, voteMemo, readVoteMemo, type Choice } from '../lib/format.ts';

const MINT = process.env.FARWEL_MINT ?? '7gdhmRUeYad9pewzv22hjkfpDA7gWsRaoBCKEsPTXj7Z';
const conn = new Connection(process.env.SOLANA_RPC ?? 'https://api.mainnet-beta.solana.com', 'confirmed');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const arg = process.argv[2];

if (arg === 'count') {
  const list = await conn.getSignaturesForAddress(new PublicKey(VOTES), { limit: 1000 });
  const ballots = new Map<string, Choice>();
  for (const x of list) { // newest first: the first ballot met for a wallet is the one that counts
    if (x.err || !x.memo || !readVoteMemo(x.memo)) continue;
    const tx = await conn.getParsedTransaction(x.signature, { maxSupportedTransactionVersion: 0 });
    await sleep(400);
    const k = tx?.transaction.message.accountKeys[0];
    if (!tx || tx.meta?.err || !k?.signer) continue;
    let m: Choice | null = null;
    for (const ix of tx.transaction.message.instructions as any[]) if (ix.programId.toBase58() === MEMO_PROGRAM && typeof ix.parsed === 'string') m = readVoteMemo(ix.parsed) ?? m;
    if (m && !ballots.has(k.pubkey.toBase58())) ballots.set(k.pubkey.toBase58(), m);
  }
  const weight: Record<string, number> = Object.fromEntries(CHOICES.map((c) => [c, 0]));
  for (const [who, m] of ballots) {
    const r = await conn.getParsedTokenAccountsByOwner(new PublicKey(who), { mint: new PublicKey(MINT) });
    await sleep(400);
    weight[m] += r.value.reduce((a, t) => a + Number(t.account.data.parsed.info.tokenAmount.uiAmount ?? 0), 0);
  }
  console.log('wallets with a ballot', ballots.size);
  for (const c of CHOICES) console.log('Farwel ' + c, Math.floor(weight[c]));
} else if ((CHOICES as readonly string[]).includes(arg)) {
  const at = process.argv.indexOf('--key');
  if (at < 0) throw new Error('give a keypair file with --key');
  const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.argv[at + 1], 'utf8'))));
  const bh = await conn.getLatestBlockhash('confirmed');
  const tx = new Transaction({ feePayer: kp.publicKey, blockhash: bh.blockhash, lastValidBlockHeight: bh.lastValidBlockHeight });
  tx.add(SystemProgram.transfer({ fromPubkey: kp.publicKey, toPubkey: new PublicKey(VOTES), lamports: 0 }));
  tx.add(new TransactionInstruction({ programId: new PublicKey(MEMO_PROGRAM), keys: [{ pubkey: kp.publicKey, isSigner: true, isWritable: false }], data: Buffer.from(voteMemo(arg as Choice), 'utf8') }));
  tx.sign(kp);
  if (process.argv.includes('--dry')) {
    const sim = await conn.simulateTransaction(tx);
    console.log('simulated', sim.value.err ?? 'ok', sim.value.unitsConsumed);
  } else {
    const sig = await conn.sendRawTransaction(tx.serialize(), { maxRetries: 5 });
    let ok = false;
    for (let w = 0; w < 40 && !ok; w++) {
      await sleep(1500);
      const st = (await conn.getSignatureStatuses([sig])).value[0];
      if (st?.err) throw new Error('failed ' + JSON.stringify(st.err));
      ok = !!st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized');
    }
    console.log(ok ? 'ballot recorded' : 'not confirmed', sig);
  }
} else {
  console.log('usage: ballot.mts count | ballot.mts <15|42|110> --key file.json [--dry]');
}
