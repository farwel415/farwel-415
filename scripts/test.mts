import { readFileSync } from 'node:fs';
import { Connection, PublicKey, Transaction, TransactionInstruction, ComputeBudgetProgram } from '@solana/web3.js';
import { loadModel, encode, decode, generate } from '../lib/engine.ts';
import { describe, memos, parseMemo, unb64, leafHash, hex, sha256, seedFor, tokensHash, MEMO_PROGRAM } from '../lib/format.ts';
import manifest from '../lib/manifest.json' with { type: 'json' };

let pass = 0, fail = 0;
const ok = (c: boolean, name: string) => { c ? pass++ : fail++; console.log(c ? '  ok  ' : ' FAIL ', name); };

const file = new Uint8Array(readFileSync('public/model/farwel-1.7.fwl'));
const d = await describe(file, 'Farwel 1.7');
ok(d.manifest.h === manifest.h && d.manifest.s === manifest.s, 'file matches the committed fingerprint');
const list = memos(d);
ok(list.length === manifest.memos, 'memo count');

// read it back the way the browser does
const got = new Uint8Array(d.manifest.b);
let spine = new Uint8Array(0), refused = 0, kept = 0;
const sp: Uint8Array[] = [];
for (const m of list) { const p = parseMemo(m)!; if (p.k === 'S') sp[p.i] = unb64(p.data); }
spine = new Uint8Array(sp.reduce((a, c) => a + c.length, 0)); let o = 0; for (const c of sp) { spine.set(c, o); o += c.length; }
ok(hex(await sha256(spine)) === manifest.s, 'spine matches the manifest');
const tampered = list.slice();
tampered.push(list[40].replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')).replace(':P:', ':P:'));
for (const m of [tampered[tampered.length - 1], ...list]) {
  const p = parseMemo(m)!; if (p.k !== 'P') continue;
  const bytes = unb64(p.data);
  const lh = await leafHash(p.i, bytes);
  if (hex(lh) !== hex(spine.subarray(p.i * 32, p.i * 32 + 32))) { refused++; continue; }
  got.set(bytes, p.i * 720); kept++;
}
ok(refused === 1 && kept === manifest.p, 'tampered piece refused, ' + kept + ' pieces kept');
ok(hex(await sha256(got)) === manifest.h, 'reassembled file has the fingerprint');

const model = loadModel(got);
const line = { q: 'The bird was', slot: 123456789, bh: 'ExampleBlockhash11111111111111111111111111', t: 80, p: 90, n: 60 };
const seed = await seedFor(manifest.h, line);
const a = [...generate(model, encode(model, line.q), { temp: line.t, topP: line.p, max: line.n, seed })];
const b = [...generate(model, encode(model, line.q), { temp: line.t, topP: line.p, max: line.n, seed })];
ok(a.length > 10 && a.join() === b.join(), 'same seed, same tokens');
console.log('      ', JSON.stringify(decode(model, a, 0)), await tokensHash(a));
const c = [...generate(model, encode(model, line.q), { temp: line.t, topP: line.p, max: line.n, seed: await seedFor(manifest.h, { ...line, slot: 1 }) })];
ok(a.join() !== c.join(), 'another slot, another line');
ok(decode(model, encode(model, 'Héllo wörld 🙂')) === 'Héllo wörld 🙂', 'tokenizer round trip with bytes');

// does the longest memo fit a Solana transaction? simulate on mainnet
try {
  const conn = new Connection(process.env.SOLANA_RPC ?? 'https://api.mainnet-beta.solana.com');
  const payer = new PublicKey('5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9');
  const longest = list.reduce((x, y) => (y.length > x.length ? y : x));
  const tx = new Transaction({ feePayer: payer, recentBlockhash: (await conn.getLatestBlockhash()).blockhash });
  tx.add(ComputeBudgetProgram.setComputeUnitLimit({ units: 600000 }));
  tx.add(new TransactionInstruction({ programId: new PublicKey(MEMO_PROGRAM), keys: [{ pubkey: payer, isSigner: true, isWritable: false }], data: Buffer.from(longest, 'utf8') }));
  const size = tx.serialize({ requireAllSignatures: false, verifySignatures: false }).length;
  const sim = await conn.simulateTransaction(tx);
  ok(size <= 1232 && !sim.value.err, `longest piece: ${size} B of 1232, ${sim.value.unitsConsumed} CU, err ${JSON.stringify(sim.value.err)}`);
} catch (e) { ok(false, 'mainnet simulation: ' + (e as Error).message.slice(0, 200)); }
console.log(pass, 'passed,', fail, 'failed');
process.exit(fail ? 1 : 0);
