// Terminal reader: rebuilds the model file from the ledger alone and checks it.
//   node --experimental-strip-types scripts/read.mts [--rpc <url>] [--out farwel-415.fwl]
// It trusts nothing but lib/manifest.json (the fingerprint). Every piece is checked against the spine,
// the spine against the manifest, and the rebuilt file against the fingerprint.
import { writeFileSync } from 'node:fs';
import { parseMemo, unb64, leafHash, hex, sha256, MEMO_PROGRAM, SPINE_CHUNK } from '../lib/format.ts';
import manifest from '../lib/manifest.json' with { type: 'json' };
import library from '../lib/library.json' with { type: 'json' };

const arg = (k: string) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : undefined; };
const RPC = arg('rpc') ?? process.env.SOLANA_RPC ?? 'https://api.mainnet-beta.solana.com';
const out = arg('out') ?? 'farwel-415.fwl';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function rpc(method: string, params: unknown[]): Promise<any> {
  for (let a = 0; ; a++) {
    try {
      const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
      if (r.ok) { const j = await r.json(); if (!j.error) return j.result; }
    } catch { /* retry */ }
    if (a > 40) throw new Error('the node keeps refusing ' + method);
    await sleep(Math.min(8000, 600 * (a + 1)));
  }
}

const sigs: string[] = [];
for (let before: string | undefined; ;) {
  const page = await rpc('getSignaturesForAddress', [library.address, { limit: 1000, before }]);
  for (const x of page) if (!x.err) sigs.push(x.signature);
  if (page.length < 1000) break;
  before = page[page.length - 1].signature;
}
sigs.reverse();
console.log(`${sigs.length} transactions at ${library.address}`);

const file = new Uint8Array(manifest.b), have = new Uint8Array(manifest.p);
const spineParts: Uint8Array[] = [], waiting: { i: number; bytes: Uint8Array }[] = [];
let manifestOk = false, read = 0, refused = 0;
for (let n = 0; n < sigs.length; n++) {
  const tx = await rpc('getTransaction', [sigs[n], { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }]);
  const keys = tx?.transaction?.message?.accountKeys;
  if (!tx || tx.meta?.err || keys?.[0]?.pubkey !== library.address || !keys[0].signer) continue;
  const ix = tx.transaction.message.instructions.find((i: any) => i.programId === MEMO_PROGRAM && typeof i.parsed === 'string');
  const p = ix ? parseMemo(ix.parsed) : null;
  if (!p) continue;
  if (p.k === 'M') manifestOk ||= p.manifest.h === manifest.h && p.manifest.s === manifest.s;
  else if (p.k === 'S') spineParts[p.i] = unb64(p.data);
  else waiting.push({ i: p.i, bytes: unb64(p.data) });
  if (n % 25 === 0) process.stdout.write(`\rread ${n + 1} / ${sigs.length}`);
}
const spine = new Uint8Array(manifest.p * 32);
{ let o = 0; for (const c of spineParts) { if (!c) break; spine.set(c.subarray(0, Math.min(c.length, spine.length - o)), o); o += c.length; } }
if (spineParts.filter(Boolean).length !== Math.ceil((manifest.p * 32) / SPINE_CHUNK) || hex(await sha256(spine)) !== manifest.s) { console.log('\nspine does not match the manifest'); process.exit(1); }
for (const w of waiting) {
  if (w.i >= manifest.p || have[w.i]) continue;
  if (hex(await leafHash(w.i, w.bytes)) !== hex(spine.subarray(w.i * 32, w.i * 32 + 32))) { refused++; continue; }
  file.set(w.bytes, w.i * manifest.z); have[w.i] = 1; read++;
}
const h = hex(await sha256(file));
console.log(`\npieces ${read} / ${manifest.p}, refused ${refused}, manifest on chain ${manifestOk ? 'yes' : 'no'}`);
console.log(`fingerprint ${h} ${h === manifest.h ? 'matches' : 'DOES NOT MATCH'}`);
if (read !== manifest.p || h !== manifest.h) process.exit(1);
writeFileSync(out, file);
console.log('wrote', out);
