// Farwel integer engine.
// Every operation below is done on whole numbers (held in float64, always far
// below 2^53, so each step is exact). No Math.exp, no Math.sin, no float
// rounding that could differ between machines: the exp, sigmoid and rotation
// tables are part of the model file itself. Same file + same prompt + same
// seed = same tokens, on any device.

export type Mat = { q: Int8Array; m: Uint32Array; rows: number; cols: number };

export type Layer = {
  wq: Mat; wk: Mat; wv: Mat; wo: Mat; w1: Mat; w2: Mat; w3: Mat;
  rmsA: Int16Array; rmsF: Int16Array;
};

export type Model = {
  name: string;
  source: string;
  dim: number; hidden: number; layers: number; heads: number; kvHeads: number;
  vocab: number; seq: number;
  emb: Mat;
  L: Layer[];
  rmsFinal: Int16Array;
  exp: Uint32Array;   // exp(-d), d in [0,16], step 1/64, Q24
  sig: Uint32Array;   // sigmoid(x), x in [-8,8], step 1/64, Q16
  ropeC: Int16Array;  // cos(pos * freq), Q14
  ropeS: Int16Array;  // sin(pos * freq), Q14
  tokScores: Int32Array;
  tokStr: string[];   // binary strings (one char per byte)
  tokIndex: Map<string, number>;
  bytes: number;
};

const Q = 65536;

function copy(buf: Uint8Array, off: number, len: number): ArrayBuffer {
  return buf.slice(off, off + len).buffer as ArrayBuffer;
}

export function loadModel(buf: Uint8Array): Model {
  if (buf[0] !== 0x46 || buf[1] !== 0x57 || buf[2] !== 0x4c || buf[3] !== 0x31) throw new Error('not a FWL1 file');
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const hlen = dv.getUint32(4, true);
  let hs = '';
  for (let i = 0; i < hlen; i++) hs += String.fromCharCode(buf[8 + i]);
  const h = JSON.parse(hs);
  const base = 8 + hlen;
  const sec = (name: string): [number, number] => {
    const s = h.sections[name];
    if (!s) throw new Error('missing section ' + name);
    return [base + s[0], s[1]];
  };
  const i8 = (n: string) => { const [o, l] = sec(n); return new Int8Array(copy(buf, o, l)); };
  const u32 = (n: string) => { const [o, l] = sec(n); return new Uint32Array(copy(buf, o, l)); };
  const i32 = (n: string) => { const [o, l] = sec(n); return new Int32Array(copy(buf, o, l)); };
  const i16 = (n: string) => { const [o, l] = sec(n); return new Int16Array(copy(buf, o, l)); };
  const mat = (n: string, rows: number, cols: number): Mat => ({ q: i8(n + '.q'), m: u32(n + '.m'), rows, cols });

  const { dim, hidden, layers, heads, kvHeads, vocab, seq } = h;
  const kvDim = (dim * kvHeads) / heads;
  const L: Layer[] = [];
  for (let l = 0; l < layers; l++) {
    const p = 'L' + l + '.';
    L.push({
      wq: mat(p + 'wq', dim, dim), wk: mat(p + 'wk', kvDim, dim), wv: mat(p + 'wv', kvDim, dim),
      wo: mat(p + 'wo', dim, dim), w1: mat(p + 'w1', hidden, dim), w2: mat(p + 'w2', dim, hidden),
      w3: mat(p + 'w3', hidden, dim), rmsA: i16(p + 'rmsA'), rmsF: i16(p + 'rmsF'),
    });
  }
  const [to, tl] = sec('tok.blob');
  const tokStr: string[] = [];
  const tokIndex = new Map<string, number>();
  let p = to;
  while (p < to + tl) {
    const n = buf[p++];
    let s = '';
    for (let i = 0; i < n; i++) s += String.fromCharCode(buf[p + i]);
    p += n;
    if (!tokIndex.has(s)) tokIndex.set(s, tokStr.length);
    tokStr.push(s);
  }
  return {
    name: h.name, source: h.source, dim, hidden, layers, heads, kvHeads, vocab, seq,
    emb: mat('emb', vocab, dim), L, rmsFinal: i16('rmsFinal'),
    exp: u32('exp'), sig: u32('sig'), ropeC: i16('ropeC'), ropeS: i16('ropeS'),
    tokScores: i32('tok.scores'), tokStr, tokIndex, bytes: buf.length,
  };
}

function matvec(out: Float64Array, w: Mat, x: Float64Array) {
  const { q, m, rows, cols } = w;
  for (let r = 0; r < rows; r++) {
    let acc = 0;
    const b = r * cols;
    for (let c = 0; c < cols; c++) acc += q[b + c] * x[c];
    out[r] = Math.floor((Math.floor(acc / 4096) * m[r]) / 4096);
  }
}

function isqrt(n: number): number {
  let r = Math.floor(Math.sqrt(n));
  while (r * r > n) r--;
  while ((r + 1) * (r + 1) <= n) r++;
  return r;
}

function rmsnorm(out: Float64Array, x: Float64Array, w: Int16Array, dim: number) {
  let ss = 0;
  for (let i = 0; i < dim; i++) { const v = Math.floor(x[i] / 16); ss += v * v; }
  let rms = isqrt(Math.floor(ss / dim) + 168); // Q12, 168 = 1e-5 in Q24
  if (rms < 1) rms = 1;
  for (let i = 0; i < dim; i++) out[i] = Math.floor((Math.floor((x[i] * 4096) / rms) * w[i]) / 4096);
}

// exp(-d) for d >= 0 in Q16, result Q24
function expNeg(tab: Uint32Array, d: number): number {
  if (d >= 16 * Q) return 0;
  const i = Math.floor(d / 1024), f = d - i * 1024;
  return tab[i] - Math.floor(((tab[i] - tab[i + 1]) * f) / 1024);
}

function sigmoid(tab: Uint32Array, x: number): number {
  if (x <= -8 * Q) return 0;
  if (x >= 8 * Q) return Q;
  const u = x + 8 * Q;
  const i = Math.floor(u / 1024), f = u - i * 1024;
  return tab[i] + Math.floor(((tab[i + 1] - tab[i]) * f) / 1024);
}

export class Session {
  m: Model;
  x: Float64Array; xb: Float64Array; xb2: Float64Array;
  hb: Float64Array; hb2: Float64Array;
  qv: Float64Array; kc: Float64Array[]; vc: Float64Array[];
  att: Float64Array; logits: Float64Array;
  kvDim: number; headSize: number;

  constructor(m: Model) {
    this.m = m;
    this.kvDim = (m.dim * m.kvHeads) / m.heads;
    this.headSize = m.dim / m.heads;
    this.x = new Float64Array(m.dim); this.xb = new Float64Array(m.dim); this.xb2 = new Float64Array(m.dim);
    this.hb = new Float64Array(m.hidden); this.hb2 = new Float64Array(m.hidden);
    this.qv = new Float64Array(m.dim);
    this.kc = []; this.vc = [];
    for (let l = 0; l < m.layers; l++) {
      this.kc.push(new Float64Array(m.seq * this.kvDim));
      this.vc.push(new Float64Array(m.seq * this.kvDim));
    }
    this.att = new Float64Array(m.seq);
    this.logits = new Float64Array(m.vocab);
  }

  // one token in, logits (Q16) out
  forward(token: number, pos: number): Float64Array {
    const m = this.m, { dim, hidden, heads, kvHeads } = m;
    const { x, xb, xb2, hb, hb2, qv, att, kvDim, headSize } = this;
    const kvMul = heads / kvHeads, half = headSize / 2;
    const em = m.emb.m[token], eb = token * dim;
    for (let i = 0; i < dim; i++) x[i] = Math.floor((m.emb.q[eb + i] * em) / 256);

    for (let l = 0; l < m.layers; l++) {
      const L = m.L[l];
      rmsnorm(xb, x, L.rmsA, dim);
      const kc = this.kc[l], vc = this.vc[l];
      const k = kc.subarray(pos * kvDim, (pos + 1) * kvDim);
      const v = vc.subarray(pos * kvDim, (pos + 1) * kvDim);
      matvec(qv, L.wq, xb); matvec(k, L.wk, xb); matvec(v, L.wv, xb);

      for (let i = 0; i < dim; i += 2) {
        const hd = (i % headSize) / 2;
        const c = m.ropeC[pos * half + hd], s = m.ropeS[pos * half + hd];
        const a = qv[i], b = qv[i + 1];
        qv[i] = Math.floor((a * c - b * s) / 16384);
        qv[i + 1] = Math.floor((a * s + b * c) / 16384);
        if (i < kvDim) {
          const a2 = k[i], b2 = k[i + 1];
          k[i] = Math.floor((a2 * c - b2 * s) / 16384);
          k[i + 1] = Math.floor((a2 * s + b2 * c) / 16384);
        }
      }

      for (let h = 0; h < heads; h++) {
        const qo = h * headSize, ko = Math.floor(h / kvMul) * headSize;
        let mx = -Infinity;
        for (let t = 0; t <= pos; t++) {
          let s = 0;
          const kb = t * kvDim + ko;
          for (let i = 0; i < headSize; i++) s += qv[qo + i] * kc[kb + i];
          // Q32 -> Q16, then / sqrt(headSize) with a fixed Q16 constant
          s = Math.floor((Math.floor(s / Q) * INV_SQRT[headSize]) / Q);
          att[t] = s;
          if (s > mx) mx = s;
        }
        let sum = 0;
        for (let t = 0; t <= pos; t++) { const e = expNeg(m.exp, mx - att[t]); att[t] = e; sum += e; }
        for (let i = 0; i < headSize; i++) xb2[qo + i] = 0;
        for (let t = 0; t <= pos; t++) {
          const p = Math.floor((att[t] * Q) / sum);
          if (p === 0) continue;
          const vb = t * kvDim + ko;
          for (let i = 0; i < headSize; i++) xb2[qo + i] += p * vc[vb + i];
        }
        for (let i = 0; i < headSize; i++) xb2[qo + i] = Math.floor(xb2[qo + i] / Q);
      }
      matvec(xb, L.wo, xb2);
      for (let i = 0; i < dim; i++) x[i] += xb[i];

      rmsnorm(xb, x, L.rmsF, dim);
      matvec(hb, L.w1, xb); matvec(hb2, L.w3, xb);
      for (let i = 0; i < hidden; i++) {
        const silu = Math.floor((hb[i] * sigmoid(m.sig, hb[i])) / Q);
        hb[i] = Math.floor((silu * hb2[i]) / Q);
      }
      matvec(xb, L.w2, hb);
      for (let i = 0; i < dim; i++) x[i] += xb[i];
    }
    rmsnorm(xb, x, m.rmsFinal, dim);
    matvec(this.logits, m.emb, xb);
    return this.logits;
  }
}

// 1/sqrt(n) in Q16 for the head sizes we use
const INV_SQRT: Record<number, number> = { 4: 32768, 8: 23170, 16: 16384, 32: 11585, 64: 8192 };

// xoshiro128** on 32-bit integers
export function makeRng(seed: Uint8Array): () => number {
  const s = new Uint32Array(4);
  for (let i = 0; i < 4; i++) s[i] = (seed[i * 4] | (seed[i * 4 + 1] << 8) | (seed[i * 4 + 2] << 16) | (seed[i * 4 + 3] << 24)) >>> 0;
  if ((s[0] | s[1] | s[2] | s[3]) === 0) s[0] = 1;
  const rotl = (x: number, k: number) => ((x << k) | (x >>> (32 - k))) >>> 0;
  return () => {
    const r = Math.imul(rotl(Math.imul(s[1], 5) >>> 0, 7), 9) >>> 0;
    const t = (s[1] << 9) >>> 0;
    s[2] ^= s[0]; s[3] ^= s[1]; s[1] ^= s[2]; s[0] ^= s[3]; s[2] ^= t; s[3] = rotl(s[3], 11);
    return r;
  };
}

// temp and topP are whole percents (80 = 0.80). temp 0 = always the top token.
export function sample(m: Model, logits: Float64Array, temp: number, topP: number, rng: () => number): number {
  const n = logits.length;
  if (temp <= 0) {
    let b = 0;
    for (let i = 1; i < n; i++) if (logits[i] > logits[b]) b = i;
    return b;
  }
  const z = new Float64Array(n);
  let mx = -Infinity;
  for (let i = 0; i < n; i++) { z[i] = Math.floor((logits[i] * 100) / temp); if (z[i] > mx) mx = z[i]; }
  const w = new Float64Array(n);
  let total = 0;
  for (let i = 0; i < n; i++) { w[i] = Math.floor(expNeg(m.exp, mx - z[i]) / 256); total += w[i]; }
  const idx: number[] = [];
  for (let i = 0; i < n; i++) if (w[i] > 0) idx.push(i);
  idx.sort((a, b) => (w[b] - w[a]) || (a - b));
  let cut = idx.length, cum = 0;
  if (topP > 0 && topP < 100) {
    for (let i = 0; i < idx.length; i++) {
      cum += w[idx[i]];
      if (cum * 100 >= topP * total) { cut = i + 1; break; }
    }
  } else cum = total;
  if (cut === idx.length) cum = total;
  const r = Math.floor(((rng() >>> 8) * cum) / 16777216);
  let c = 0;
  for (let i = 0; i < cut; i++) { c += w[idx[i]]; if (r < c) return idx[i]; }
  return idx[cut - 1];
}

function utf8(s: string): Uint8Array { return new TextEncoder().encode(s); }

export function encode(m: Model, text: string): number[] {
  const out: number[] = [];
  if (text.length === 0) return out;
  const sp = m.tokIndex.get(' ');
  if (sp !== undefined) out.push(sp);
  const b = utf8(text);
  let i = 0;
  while (i < b.length) {
    let n = 1;
    if (b[i] >= 0xf0) n = 4; else if (b[i] >= 0xe0) n = 3; else if (b[i] >= 0xc0) n = 2;
    let s = '';
    for (let j = 0; j < n && i + j < b.length; j++) s += String.fromCharCode(b[i + j]);
    const id = m.tokIndex.get(s);
    if (id !== undefined) out.push(id);
    else for (let j = 0; j < s.length; j++) out.push(s.charCodeAt(j) + 3);
    i += s.length;
  }
  for (;;) {
    let best = -Infinity, bi = -1, bid = -1;
    for (let j = 0; j < out.length - 1; j++) {
      const id = m.tokIndex.get(m.tokStr[out[j]] + m.tokStr[out[j + 1]]);
      if (id !== undefined && m.tokScores[id] > best) { best = m.tokScores[id]; bi = j; bid = id; }
    }
    if (bi < 0) break;
    out.splice(bi, 2, bid);
  }
  return out;
}

export function pieceBytes(m: Model, prev: number, tok: number): number[] {
  let s = m.tokStr[tok];
  if (prev === 1 && s[0] === ' ') s = s.slice(1);
  const mm = /^<0x([0-9A-Fa-f]{2})>$/.exec(s);
  if (mm) return [parseInt(mm[1], 16)];
  const o: number[] = [];
  for (let i = 0; i < s.length; i++) o.push(s.charCodeAt(i));
  return o;
}

export function decode(m: Model, toks: number[], prev = 1): string {
  const o: number[] = [];
  let p = prev;
  for (const t of toks) { for (const b of pieceBytes(m, p, t)) o.push(b); p = t; }
  return new TextDecoder().decode(new Uint8Array(o));
}

export type GenOpts = { temp: number; topP: number; max: number; seed: Uint8Array };

// Feeds BOS + prompt, then writes up to `max` new tokens. Returns only the new ones.
export function* generate(m: Model, prompt: number[], o: GenOpts): Generator<number> {
  const s = new Session(m);
  const rng = makeRng(o.seed);
  const input = [1, ...prompt].slice(0, m.seq - 1);
  let logits = s.forward(input[0], 0);
  for (let i = 1; i < input.length; i++) logits = s.forward(input[i], i);
  let pos = input.length;
  for (let n = 0; n < o.max && pos < m.seq; n++) {
    const t = sample(m, logits, o.temp, o.topP, rng);
    if (t === 1 || t === 2) return;
    yield t;
    logits = s.forward(t, pos++);
  }
}
