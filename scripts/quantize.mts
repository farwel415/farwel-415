// Turns the open stories260K float weights into the Farwel whole-number file.
//   node --experimental-strip-types scripts/quantize.mts
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { loadModel, encode, decode, generate, Session } from '../lib/engine.ts';

const src = readFileSync('model/src/stories260K.bin');
const tok = readFileSync('model/src/tok512.bin');
const hd = new Int32Array(src.buffer.slice(src.byteOffset, src.byteOffset + 28));
const [dim, hidden, layers, heads, kvHeads, vocabRaw, seq] = hd;
const vocab = Math.abs(vocabRaw);
const headSize = dim / heads, kvDim = (dim * kvHeads) / heads;
const f = new Float32Array(src.buffer.slice(src.byteOffset + 28));
let p = 0;
const take = (n: number) => { const a = f.subarray(p, p + n); p += n; return a; };
const emb = take(vocab * dim);
const rmsA = take(layers * dim);
const wq = take(layers * dim * dim), wk = take(layers * dim * kvDim), wv = take(layers * dim * kvDim);
const wo = take(layers * dim * dim), rmsF = take(layers * dim), w1 = take(layers * dim * hidden), w2 = take(layers * hidden * dim);
const w3 = take(layers * dim * hidden), rmsFinal = take(dim);

const parts: { name: string; data: Uint8Array }[] = [];
const add = (name: string, a: ArrayBufferView) => parts.push({ name, data: new Uint8Array(a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength)) });

function quantMat(name: string, w: Float32Array, rows: number, cols: number) {
  const q = new Int8Array(rows * cols), m = new Uint32Array(rows);
  for (let r = 0; r < rows; r++) {
    let mx = 0;
    for (let c = 0; c < cols; c++) mx = Math.max(mx, Math.abs(w[r * cols + c]));
    if (mx === 0) mx = 1e-8;
    m[r] = Math.round((mx / 127) * 16777216);
    for (let c = 0; c < cols; c++) q[r * cols + c] = Math.max(-127, Math.min(127, Math.round((w[r * cols + c] / mx) * 127)));
  }
  add(name + '.q', q); add(name + '.m', m);
}
function quantRms(name: string, w: Float32Array) {
  const o = new Int16Array(w.length);
  for (let i = 0; i < w.length; i++) {
    const v = Math.round(w[i] * 4096);
    if (Math.abs(v) > 32767) throw new Error('rms weight out of range ' + w[i]);
    o[i] = v;
  }
  add(name, o);
}

quantMat('emb', emb, vocab, dim);
for (let l = 0; l < layers; l++) {
  const P = 'L' + l + '.';
  quantMat(P + 'wq', wq.subarray(l * dim * dim, (l + 1) * dim * dim), dim, dim);
  quantMat(P + 'wk', wk.subarray(l * dim * kvDim, (l + 1) * dim * kvDim), kvDim, dim);
  quantMat(P + 'wv', wv.subarray(l * dim * kvDim, (l + 1) * dim * kvDim), kvDim, dim);
  quantMat(P + 'wo', wo.subarray(l * dim * dim, (l + 1) * dim * dim), dim, dim);
  quantMat(P + 'w1', w1.subarray(l * dim * hidden, (l + 1) * dim * hidden), hidden, dim);
  quantMat(P + 'w2', w2.subarray(l * dim * hidden, (l + 1) * dim * hidden), dim, hidden);
  quantMat(P + 'w3', w3.subarray(l * dim * hidden, (l + 1) * dim * hidden), hidden, dim);
  quantRms(P + 'rmsA', rmsA.subarray(l * dim, (l + 1) * dim));
  quantRms(P + 'rmsF', rmsF.subarray(l * dim, (l + 1) * dim));
}
quantRms('rmsFinal', rmsFinal);

const expT = new Uint32Array(1025), sigT = new Uint32Array(1025);
for (let i = 0; i <= 1024; i++) {
  expT[i] = Math.round(Math.exp(-i / 64) * 16777216);
  sigT[i] = Math.round((1 / (1 + Math.exp(-(i / 64 - 8)))) * 65536);
}
add('exp', expT); add('sig', sigT);
const half = headSize / 2;
const rc = new Int16Array(seq * half), rs = new Int16Array(seq * half);
for (let t = 0; t < seq; t++) for (let j = 0; j < half; j++) {
  const fr = 1 / Math.pow(10000, (2 * j) / headSize);
  rc[t * half + j] = Math.round(Math.cos(t * fr) * 16384);
  rs[t * half + j] = Math.round(Math.sin(t * fr) * 16384);
}
add('ropeC', rc); add('ropeS', rs);

// tokenizer
const tv = new DataView(tok.buffer, tok.byteOffset, tok.byteLength);
let tp = 4;
const scores = new Int32Array(vocab);
const blob: number[] = [];
const seen = new Set<number>();
for (let i = 0; i < vocab; i++) {
  const sc = tv.getFloat32(tp, true); tp += 4;
  const len = tv.getInt32(tp, true); tp += 4;
  scores[i] = Math.round(sc * 1000);
  seen.add(scores[i]);
  blob.push(len);
  for (let j = 0; j < len; j++) blob.push(tok[tp + j]);
  tp += len;
}
add('tok.scores', scores); add('tok.blob', new Uint8Array(blob));

const sections: Record<string, [number, number]> = {};
let off = 0;
for (const s of parts) { sections[s.name] = [off, s.data.length]; off += s.data.length; }
const header = JSON.stringify({
  fmt: 'FWL1', name: 'Farwel 1.7',
  source: 'stories260K by Andrej Karpathy (karpathy/tinyllamas, MIT), quantised to whole numbers',
  dim, hidden, layers, heads, kvHeads, vocab, seq, sections,
});
const hb = new TextEncoder().encode(header);
const out = new Uint8Array(8 + hb.length + off);
out.set([0x46, 0x57, 0x4c, 0x31], 0);
new DataView(out.buffer).setUint32(4, hb.length, true);
out.set(hb, 8);
let o = 8 + hb.length;
for (const s of parts) { out.set(s.data, o); o += s.data.length; }
mkdirSync('public/model', { recursive: true });
writeFileSync('public/model/farwel-1.7.fwl', out);
console.log('wrote', out.length, 'bytes; distinct scores', seen.size, '/', vocab);

// ---- float reference, to see how far the whole-number engine drifts ----
function fmat(o: Float64Array, w: Float32Array, x: Float64Array, rows: number, cols: number) {
  for (let r = 0; r < rows; r++) { let a = 0; for (let c = 0; c < cols; c++) a += w[r * cols + c] * x[c]; o[r] = a; }
}
function frms(o: Float64Array, x: Float64Array, w: Float32Array) {
  let ss = 0; for (let i = 0; i < dim; i++) ss += x[i] * x[i];
  const k = 1 / Math.sqrt(ss / dim + 1e-5);
  for (let i = 0; i < dim; i++) o[i] = w[i] * k * x[i];
}
class FloatRef {
  kc: Float64Array[] = []; vc: Float64Array[] = []; maxAbs = 0;
  constructor() { for (let l = 0; l < layers; l++) { this.kc.push(new Float64Array(seq * kvDim)); this.vc.push(new Float64Array(seq * kvDim)); } }
  forward(token: number, pos: number) {
    const x = new Float64Array(dim), xb = new Float64Array(dim), xb2 = new Float64Array(dim);
    const q = new Float64Array(dim), h1 = new Float64Array(hidden), h3 = new Float64Array(hidden);
    for (let i = 0; i < dim; i++) x[i] = emb[token * dim + i];
    for (let l = 0; l < layers; l++) {
      frms(xb, x, rmsA.subarray(l * dim, (l + 1) * dim));
      const k = this.kc[l].subarray(pos * kvDim, (pos + 1) * kvDim), v = this.vc[l].subarray(pos * kvDim, (pos + 1) * kvDim);
      fmat(q, wq.subarray(l * dim * dim), xb, dim, dim);
      fmat(k, wk.subarray(l * dim * kvDim), xb, kvDim, dim);
      fmat(v, wv.subarray(l * dim * kvDim), xb, kvDim, dim);
      for (let i = 0; i < dim; i += 2) {
        const fr = 1 / Math.pow(10000, (i % headSize) / headSize), c = Math.cos(pos * fr), s = Math.sin(pos * fr);
        const a = q[i], b = q[i + 1]; q[i] = a * c - b * s; q[i + 1] = a * s + b * c;
        if (i < kvDim) { const a2 = k[i], b2 = k[i + 1]; k[i] = a2 * c - b2 * s; k[i + 1] = a2 * s + b2 * c; }
      }
      const kvMul = heads / kvHeads;
      for (let h = 0; h < heads; h++) {
        const qo = h * headSize, ko = Math.floor(h / kvMul) * headSize;
        const att = new Float64Array(pos + 1); let mx = -Infinity;
        for (let t = 0; t <= pos; t++) { let s = 0; for (let i = 0; i < headSize; i++) s += q[qo + i] * this.kc[l][t * kvDim + ko + i]; att[t] = s / Math.sqrt(headSize); mx = Math.max(mx, att[t]); }
        let sum = 0; for (let t = 0; t <= pos; t++) { att[t] = Math.exp(att[t] - mx); sum += att[t]; }
        for (let i = 0; i < headSize; i++) xb2[qo + i] = 0;
        for (let t = 0; t <= pos; t++) for (let i = 0; i < headSize; i++) xb2[qo + i] += (att[t] / sum) * this.vc[l][t * kvDim + ko + i];
      }
      fmat(xb, wo.subarray(l * dim * dim), xb2, dim, dim);
      for (let i = 0; i < dim; i++) x[i] += xb[i];
      frms(xb, x, rmsF.subarray(l * dim, (l + 1) * dim));
      fmat(h1, w1.subarray(l * dim * hidden), xb, hidden, dim);
      fmat(h3, w3.subarray(l * dim * hidden), xb, hidden, dim);
      for (let i = 0; i < hidden; i++) { h1[i] = (h1[i] / (1 + Math.exp(-h1[i]))) * h3[i]; this.maxAbs = Math.max(this.maxAbs, Math.abs(h1[i])); }
      fmat(xb, w2.subarray(l * hidden * dim), h1, dim, hidden);
      for (let i = 0; i < dim; i++) { x[i] += xb[i]; this.maxAbs = Math.max(this.maxAbs, Math.abs(x[i])); }
    }
    frms(xb, x, rmsFinal);
    const lg = new Float64Array(vocab); fmat(lg, emb, xb, vocab, dim);
    return lg;
  }
}

const m = loadModel(out);
const prompt = encode(m, 'Once upon a time');
console.log('prompt tokens', prompt, JSON.stringify(decode(m, prompt)));
// greedy float text, and how often the whole-number engine picks the same next token on that text
const ref = new FloatRef(), ses = new Session(m);
let toks = [1, ...prompt], agree = 0, n = 0;
for (let i = 0; i < 200; i++) {
  const lf = ref.forward(toks[i], i), li = ses.forward(toks[i], i);
  if (i >= toks.length - 1) {
    let bf = 0, bi = 0;
    for (let j = 1; j < vocab; j++) { if (lf[j] > lf[bf]) bf = j; if (li[j] > li[bi]) bi = j; }
    n++; if (bf === bi) agree++;
    if (bf === 1) break;
    toks.push(bf);
  }
}
console.log('float greedy:', decode(m, toks.slice(1)));
console.log('same top token as float:', agree, '/', n, ' max |activation| in float:', ref.maxAbs.toFixed(1));
const seed = new Uint8Array(32).fill(7);
const t0 = performance.now();
const g = [...generate(m, prompt, { temp: 0, topP: 90, max: 150, seed })];
console.log('whole-number greedy:', decode(m, [...prompt, ...g]));
console.log(g.length, 'tokens in', (performance.now() - t0).toFixed(0), 'ms');
console.log('sampled t=80:', decode(m, [...prompt, ...generate(m, prompt, { temp: 80, topP: 90, max: 120, seed })]));
