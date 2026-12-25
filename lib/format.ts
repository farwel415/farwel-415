// FWL1 ledger format. Shared by the sealing script, the server reader and the browser.
//
//   fwl1:M:{json}          the manifest: name, byte length, piece count, piece size,
//                          sha256 of the whole file (the fingerprint), sha256 of the spine
//   fwl1:S:<i>:<base64>    the spine: every piece's 32-byte leaf hash, in order
//   fwl1:P:<i>:<base64>    piece i of the file
//
// leaf(i) = sha256(u32le(i) || piece bytes). A piece whose leaf is not in the spine is refused.

export const TAG = 'fwl1';
export const PIECE = 720;
export const SPINE_CHUNK = 704; // 22 leaf hashes per memo
export const MEMO_PROGRAM = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';

export type Manifest = { n: string; b: number; p: number; z: number; h: string; s: string };

export async function sha256(b: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource));
}
export const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export function b64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s);
}
export function unb64(s: string): Uint8Array {
  const r = atob(s);
  const o = new Uint8Array(r.length);
  for (let i = 0; i < r.length; i++) o[i] = r.charCodeAt(i);
  return o;
}

export async function leafHash(i: number, piece: Uint8Array): Promise<Uint8Array> {
  const b = new Uint8Array(4 + piece.length);
  new DataView(b.buffer).setUint32(0, i, true);
  b.set(piece, 4);
  return sha256(b);
}

export function split(file: Uint8Array, size = PIECE): Uint8Array[] {
  const o: Uint8Array[] = [];
  for (let i = 0; i < file.length; i += size) o.push(file.subarray(i, Math.min(file.length, i + size)));
  return o;
}

export async function describe(file: Uint8Array, name: string) {
  const pieces = split(file);
  const spine = new Uint8Array(pieces.length * 32);
  for (let i = 0; i < pieces.length; i++) spine.set(await leafHash(i, pieces[i]), i * 32);
  const manifest: Manifest = {
    n: name, b: file.length, p: pieces.length, z: PIECE,
    h: hex(await sha256(file)), s: hex(await sha256(spine)),
  };
  return { manifest, spine, pieces };
}

export function memos(d: { manifest: Manifest; spine: Uint8Array; pieces: Uint8Array[] }): string[] {
  const o = [`${TAG}:M:${JSON.stringify(d.manifest)}`];
  split(d.spine, SPINE_CHUNK).forEach((c, i) => o.push(`${TAG}:S:${i}:${b64(c)}`));
  d.pieces.forEach((c, i) => o.push(`${TAG}:P:${i}:${b64(c)}`));
  return o;
}

export type Parsed =
  | { k: 'M'; manifest: Manifest }
  | { k: 'S'; i: number; data: string }
  | { k: 'P'; i: number; data: string };

export function parseMemo(s: string): Parsed | null {
  if (!s.startsWith(TAG + ':')) return null;
  const k = s[5];
  if (k === 'M') {
    try { return { k: 'M', manifest: JSON.parse(s.slice(7)) }; } catch { return null; }
  }
  if (k !== 'S' && k !== 'P') return null;
  const c = s.indexOf(':', 7);
  if (c < 0) return null;
  const i = Number(s.slice(7, c));
  if (!Number.isInteger(i) || i < 0) return null;
  return { k, i, data: s.slice(c + 1) };
}

// ---- a line Farwel writes, and how anyone can rerun it ----

export type Line = { q: string; slot: number; bh: string; t: number; p: number; n: number };

export async function seedFor(fingerprint: string, l: Line): Promise<Uint8Array> {
  return sha256(new TextEncoder().encode(`${TAG}:seed:${fingerprint}:${l.slot}:${l.bh}:${l.t}:${l.p}:${l.n}:${l.q}`));
}

export async function tokensHash(tokens: number[]): Promise<string> {
  const b = new Uint8Array(tokens.length * 2);
  tokens.forEach((t, i) => { b[i * 2] = t & 255; b[i * 2 + 1] = t >> 8; });
  return hex(await sha256(b)).slice(0, 16);
}

export function proofQuery(l: Line, o: string): string {
  const u = new URLSearchParams({ q: l.q, s: String(l.slot), b: l.bh, t: String(l.t), p: String(l.p), n: String(l.n), o });
  return u.toString();
}

export function readProofQuery(u: URLSearchParams): { line: Line; o: string } | null {
  const q = u.get('q'), s = Number(u.get('s')), b = u.get('b'), o = u.get('o');
  if (!q || !b || !o || !Number.isInteger(s)) return null;
  const clamp = (v: string | null, d: number, lo: number, hi: number) => {
    const x = Number(v ?? d);
    return Number.isInteger(x) ? Math.min(hi, Math.max(lo, x)) : d;
  };
  return { line: { q: q.slice(0, 200), slot: s, bh: b, t: clamp(u.get('t'), 80, 0, 200), p: clamp(u.get('p'), 90, 1, 100), n: clamp(u.get('n'), 60, 1, 300) }, o };
}
