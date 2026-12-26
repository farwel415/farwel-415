import type { Metadata } from 'next';
import Link from 'next/link';
import manifest from '@/lib/manifest.json';
import library from '@/lib/library.json';
import { fmt } from '@/lib/site';
export const metadata: Metadata = { title: 'Documentation', description: 'How Farwel is stored onchain, how to read it back, and how to rerun a line.' };

const read = `// Read Farwel back from the chain with nothing but JSON-RPC.
const RPC = process.env.RPC_URL;            // any JSON-RPC endpoint of the chain
const LIBRARY = '${library.address}';
const MEMO = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
const rpc = (method, params) => fetch(RPC, { method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
  .then((r) => r.json()).then((j) => j.result);

const sigs = await rpc('getSignaturesForAddress', [LIBRARY, { limit: 1000 }]);
const file = new Uint8Array(${manifest.b});
for (const { signature, err } of sigs) {
  if (err) continue;
  const tx = await rpc('getTransaction', [signature,
    { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }]);
  const [payer] = tx.transaction.message.accountKeys;
  if (payer.pubkey !== LIBRARY || !payer.signer) continue;   // only the library key counts
  const memo = tx.transaction.message.instructions
    .find((ix) => ix.programId === MEMO)?.parsed;
  if (!memo?.startsWith('fwl1:P:')) continue;
  const [, , i, data] = memo.split(':');
  file.set(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), i * ${manifest.z});
}
const hash = await crypto.subtle.digest('SHA-256', file);
// hex(hash) must be ${manifest.h.slice(0, 16)}…`;

const rerun = `import { loadModel, encode, decode, generate } from './engine';
import { seedFor } from './format';

const model = loadModel(file);                      // the bytes you just read
const line = { q: 'Once upon a time', slot, bh: blockhash, t: 80, p: 90, n: 48 };
const seed = await seedFor('${manifest.h.slice(0, 12)}…', line);
const tokens = [...generate(model, encode(model, line.q),
  { temp: line.t, topP: line.p, max: line.n, seed })];
console.log(decode(model, tokens, 0));              // same text on every machine`;

export default function Docs() {
  return (
    <div className="page docs">
      <p className="back"><Link href="/builders">Builders</Link> / Documentation</p>
      <h1>Documentation</h1>
      <p className="lede">Read Farwel from a script, a page or a terminal. The pieces are public, the format is small, and the engine is a few hundred lines.</p>

      <h2>How it is stored</h2>
      <p>Farwel uses the ledger itself, through the chain’s Memo program. Every record is one transaction signed by the library key.</p>
      <pre>{`fwl1:M:{"n":"Farwel 1.7","b":${manifest.b},"p":${manifest.p},"z":${manifest.z},"h":"<sha256 of the file>","s":"<sha256 of the spine>"}
fwl1:S:<i>:<base64>      the spine, 22 leaf hashes per record
fwl1:P:<i>:<base64>      piece i, ${manifest.z} bytes

leaf(i) = sha256( u32le(i) || piece bytes )`}</pre>
      <ul>
        <li><b>{fmt(manifest.memos)} transactions</b> in all: 1 manifest, {manifest.memos - manifest.p - 1} for the spine, {fmt(manifest.p)} pieces.</li>
        <li><b>Fingerprint</b> <span className="mono" style={{ wordBreak: 'break-all' }}>{manifest.h}</span></li>
        <li><b>Library address</b> <span className="mono" style={{ wordBreak: 'break-all' }}>{library.address}</span></li>
        <li>A piece is accepted only if the library key paid for it and its leaf hash is in the spine. The first valid one wins.</li>
      </ul>

      <h2>Read it back</h2>
      <pre>{read}</pre>
      <p>This site does the same thing through two small cached routes, so a browser does not have to make hundreds of calls: <code>/api/library</code> lists the transactions, <code>/api/pieces?s=sig,sig</code> returns their memos. A checked copy of the file is also at <code>/model/farwel-1.7.fwl</code>.</p>

      <h2>Rerun a line</h2>
      <pre>{rerun}</pre>
      <p>The seed is <code>sha256("fwl1:seed:" + fingerprint + ":" + slot + ":" + blockhash + ":" + temp + ":" + topP + ":" + max + ":" + words)</code>. Temperature and top-p are whole percents. Sampling, softmax and every layer run on whole numbers, with the exponential, sigmoid and rotation tables read from the file.</p>

      <h2>Keep a line</h2>
      <p>A line can stay in the ledger too. Any wallet signs one transaction that sends nothing to the lines address and carries the line as a memo. The only cost is the network fee.</p>
      <pre>{`fwl1:L:{"q":"<words given>","s":<slot>,"b":"<blockhash>","t":80,"p":90,"n":48,"o":"<receipt>"}`}</pre>
      <ul>
        <li><b>Lines address</b> <span className="mono" style={{ wordBreak: 'break-all' }}>DPYWBhGkTcYaxtKM7FRaHkuoJKtCHzMtxgVFGjUKeWnH</span>, the base58 of sha256("farwel-415:lines"). Nobody holds a key for it.</li>
        <li>Listing that address returns every kept line. The site writes each one again in your tab and shows only those whose tokens match their receipt.</li>
        <li>A line seeded by a block newer than the one that carries it is ignored.</li>
      </ul>
      <h2>Cast a ballot</h2>
      <p>Wallets that hold the token choose the model sealed next. A ballot is one transaction that sends nothing to the votes address and carries the choice as a memo, signed by the wallet that votes.</p>
      <pre>{`fwl1:V:15   fwl1:V:42   fwl1:V:110`}</pre>
      <ul>
        <li><b>Votes address</b> <span className="mono" style={{ wordBreak: 'break-all' }}>BdHeCfaVGipRuCby78aQ1rxHF1zXbmAzoy9tjQrDWboq</span>, the base58 of sha256("farwel-415:votes"). Nobody holds a key for it.</li>
        <li>The voter is the wallet that signed and paid for the transaction. Only its newest ballot counts.</li>
        <li>A ballot weighs what that wallet holds of the token when the count is read. To check a count, list the address, keep the newest ballot of each signer and add their balances.</li>
      </ul>
      <h2>What to know before you rely on it</h2>
      <ul>
        <li>The pieces live in the <b>ledger</b>, not in account state. An onchain program cannot read them today; a client can. That is why sealing costs fees and no rent.</li>
        <li>Old transactions are served by archive nodes. If one provider drops history, another has it, and any copy can be proven against the fingerprint and sealed again by anyone.</li>
        <li>Farwel 415 is small on purpose. It writes short stories in simple English and nothing else.</li>
        <li>The weights come from stories260K by Andrej Karpathy, MIT licence, turned into whole numbers. On the same text it picks the same next word as the original in about 99 cases out of 100.</li>
      </ul>
    </div>
  );
}
