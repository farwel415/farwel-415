// Writes a few real lines, each seeded by a real finalized Solana block, into lib/lines.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { loadModel, encode, decode, generate } from '../lib/engine.ts';
import { seedFor, tokensHash } from '../lib/format.ts';
import manifest from '../lib/manifest.json' with { type: 'json' };

const RPC = process.env.SOLANA_RPC ?? 'https://api.mainnet-beta.solana.com';
const rpc = async (method: string, params: unknown[]) => (await (await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()).result;
const model = loadModel(new Uint8Array(readFileSync('public/model/farwel-1.7.fwl')));
const prompts = ['Once upon a time', 'The little well was', 'Lily found a key', 'The bird was', 'Nobody could take the book', 'The moon said goodbye'];
let slot = await rpc('getSlot', [{ commitment: 'finalized' }]);
const out = [];
for (const q of prompts) {
  let b = null;
  while (!b) { b = await rpc('getBlock', [slot, { transactionDetails: 'none', rewards: false, maxSupportedTransactionVersion: 0 }]).catch(() => null); if (!b) slot--; }
  const line = { q, slot, bh: b.blockhash, t: 80, p: 90, n: 48 };
  const toks = [...generate(model, encode(model, q), { temp: line.t, topP: line.p, max: line.n, seed: await seedFor(manifest.h, line) })];
  out.push({ ...line, o: await tokensHash(toks), text: decode(model, toks, 0), time: b.blockTime });
  console.log(slot, q, '|', decode(model, toks, 0));
  slot -= 7;
}
writeFileSync('lib/lines.json', JSON.stringify(out, null, 2) + '\n');
