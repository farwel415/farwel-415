// Seals the model file into Solana's ledger, one memo per piece.
//   node --experimental-strip-types scripts/seal.mts --dry                 manifest only
//   node --experimental-strip-types scripts/seal.mts --cluster devnet      rehearsal
//   node --experimental-strip-types scripts/seal.mts --cluster mainnet-beta
// Resumable: what is already sealed is kept in keys/sealed-<cluster>.json.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { Connection, Keypair, PublicKey, Transaction, TransactionInstruction, ComputeBudgetProgram } from '@solana/web3.js';
import { describe, memos, MEMO_PROGRAM } from '../lib/format.ts';

const arg = (k: string) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : undefined; };
const dry = process.argv.includes('--dry');
const cluster = arg('cluster') ?? 'devnet';
const rpc = arg('rpc') ?? process.env.SOLANA_RPC ?? (cluster === 'devnet' ? 'https://api.devnet.solana.com' : 'https://api.mainnet-beta.solana.com');

const file = new Uint8Array(readFileSync('public/model/farwel-1.7.fwl'));
const d = await describe(file, 'Farwel 1.7');
const list = memos(d);
writeFileSync('lib/manifest.json', JSON.stringify({ ...d.manifest, memos: list.length }, null, 2) + '\n');
console.log('manifest', d.manifest, 'memos', list.length, 'longest', Math.max(...list.map((m) => m.length)));
if (dry) process.exit(0);

mkdirSync('keys', { recursive: true });
const keyPath = `keys/library-${cluster}.json`;
if (!existsSync(keyPath)) writeFileSync(keyPath, JSON.stringify(Array.from(Keypair.generate().secretKey)));
const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(keyPath, 'utf8'))));
const conn = new Connection(rpc, 'confirmed');
const libPath = 'lib/library.json';
const lib0 = existsSync(libPath) ? JSON.parse(readFileSync(libPath, 'utf8')) : {};
if (cluster === 'mainnet-beta' || !lib0.address) writeFileSync(libPath, JSON.stringify({ cluster, address: kp.publicKey.toBase58(), memos: list.length }, null, 2) + '\n');
console.log('library address', kp.publicKey.toBase58(), 'on', cluster);

// only what is still to seal has to be paid for, plus the rent-exempt floor of the account
const sealedSoFar = existsSync(`keys/sealed-${cluster}.json`) ? Object.keys(JSON.parse(readFileSync(`keys/sealed-${cluster}.json`, 'utf8'))).length : 0;
const need = Math.max(0, list.length - sealedSoFar) * 5200 + 10000 + 890880;
let bal = await conn.getBalance(kp.publicKey);
if (bal < need && cluster === 'devnet') {
  try {
    const sig = await conn.requestAirdrop(kp.publicKey, 100_000_000);
    await conn.confirmTransaction(sig, 'confirmed');
    bal = await conn.getBalance(kp.publicKey);
  } catch (e) { console.log('airdrop failed:', (e as Error).message.slice(0, 200)); }
}
console.log('balance', bal / 1e9, 'SOL, needs about', need / 1e9);
if (bal < need) { console.log('NOT ENOUGH SOL. Send', (need / 1e9).toFixed(4), 'SOL to', kp.publicKey.toBase58()); process.exit(2); }

const statePath = `keys/sealed-${cluster}.json`;
const state: Record<string, string> = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {};
const save = () => writeFileSync(statePath, JSON.stringify(state));
const memoProgram = new PublicKey(MEMO_PROGRAM);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let bh = await conn.getLatestBlockhash('confirmed');
let bhAt = Date.now();
async function blockhash() {
  if (Date.now() - bhAt > 20000) { bh = await conn.getLatestBlockhash('confirmed'); bhAt = Date.now(); }
  return bh;
}

async function sealOne(i: number): Promise<void> {
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const b = await blockhash();
      const tx = new Transaction({ feePayer: kp.publicKey, blockhash: b.blockhash, lastValidBlockHeight: b.lastValidBlockHeight });
      tx.add(ComputeBudgetProgram.setComputeUnitLimit({ units: 600000 }));
      tx.add(new TransactionInstruction({ programId: memoProgram, keys: [{ pubkey: kp.publicKey, isSigner: true, isWritable: false }], data: Buffer.from(list[i], 'utf8') }));
      tx.sign(kp);
      const raw = tx.serialize();
      const sig = await conn.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 3 });
      for (let w = 0; w < 40; w++) {
        await sleep(1500);
        const st = (await conn.getSignatureStatuses([sig])).value[0];
        if (st?.err) throw new Error('tx failed ' + JSON.stringify(st.err));
        if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) { state[i] = sig; save(); return; }
        if (w % 8 === 7) await conn.sendRawTransaction(raw, { skipPreflight: true }).catch(() => {});
      }
    } catch (e) {
      const msg = (e as Error).message;
      if (msg.includes('tx failed')) throw e;
      await sleep(1500 + attempt * 1000);
    }
  }
  throw new Error('could not seal memo ' + i);
}

// manifest first, then the spine, then the pieces
const todo = list.map((_, i) => i).filter((i) => !state[i]);
if (todo[0] === 0) { await sealOne(0); todo.shift(); console.log('manifest sealed', state[0]); }
const conc = Number(arg('conc') ?? 6);
let done = list.length - todo.length;
async function worker() {
  for (;;) {
    const i = todo.shift();
    if (i === undefined) return;
    await sealOne(i);
    done++;
    if (done % 20 === 0 || done === list.length) console.log(done, '/', list.length);
  }
}
await Promise.all(Array.from({ length: conc }, worker));
console.log('sealed. library', kp.publicKey.toBase58(), 'balance left', (await conn.getBalance(kp.publicKey)) / 1e9);
