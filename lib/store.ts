'use client';
// One shared reader for the whole site. It does two things:
//  1. fetches the mirror copy, checks it against the committed fingerprint, and wakes the model up
//  2. reads the pieces back from Solana, checks each one against the spine, and rebuilds the file
import { useSyncExternalStore } from 'react';
import { loadModel, type Model } from './engine';
import { describe, hex, leafHash, parseMemo, sha256, unb64, SPINE_CHUNK } from './format';
import manifest from './manifest.json';

export type PieceInfo = { sig?: string; slot?: number };
export type State = {
  model: Model | null;
  source: 'none' | 'mirror' | 'chain';
  mirror: 'loading' | 'ok' | 'bad' | 'error';
  local: number;            // pieces of the mirror checked against the spine
  chain: 'loading' | 'unsealed' | 'reading' | 'sealed' | 'error';
  read: number;             // pieces read from Solana and accepted
  refused: number;
  sealedMemos: number;
  address: string;
  cluster: string;
  lastSlot: number;
  pieces: PieceInfo[];
  leaves: string[];
  file: Uint8Array | null;   // the file as it came out of the ledger, kept so a visitor can take it
};

let state: State = {
  model: null, source: 'none', mirror: 'loading', local: 0, chain: 'loading', read: 0, refused: 0,
  sealedMemos: 0, address: '', cluster: 'mainnet-beta', lastSlot: 0, pieces: [], leaves: [], file: null,
};
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let started = false;
function start() {
  if (started || typeof window === 'undefined') return;
  started = true;
  mirror().catch(() => set({ mirror: 'error' }));
  chain().catch(() => set({ chain: 'error' }));
}

async function mirror() {
  const r = await fetch('/model/farwel-1.7.fwl');
  const file = new Uint8Array(await r.arrayBuffer());
  const d = await describe(file, manifest.n);
  if (d.manifest.h !== manifest.h || d.manifest.s !== manifest.s) { set({ mirror: 'bad' }); return; }
  const leaves: string[] = [];
  for (let i = 0; i < d.pieces.length; i++) leaves.push(hex(d.spine.subarray(i * 32, i * 32 + 32)));
  if (!state.model) set({ model: loadModel(file), source: 'mirror' });
  set({ mirror: 'ok', leaves });
  // let the count climb so the eye can follow it
  for (let n = 0; n <= manifest.p; n += 5) { set({ local: Math.min(manifest.p, n) }); await sleep(28); }
  set({ local: manifest.p });
}

async function chain() {
  const lib = await (await fetch('/api/library')).json();
  const sigs: { s: string; slot: number; m?: string }[] = lib.sigs ?? [];
  // The node returns each record's text with the list, so one request carries the whole library.
  // Nothing is taken on trust: every piece is still checked against the spine, and the file against the fingerprint.
  const inList = sigs.filter((x) => x.m).length >= manifest.memos;
  set({ address: lib.address, cluster: lib.cluster, sealedMemos: sigs.length });
  if (lib.error && !sigs.length) { set({ chain: 'error' }); return; }
  if (!sigs.length) { set({ chain: 'unsealed' }); return; }
  set({ chain: 'reading', lastSlot: sigs[sigs.length - 1].slot });

  const spineParts: Uint8Array[] = [];
  let spine: Uint8Array | null = null;
  let manifestOk = false;
  const waiting: { i: number; bytes: Uint8Array; sig: string; slot: number }[] = [];
  const file = new Uint8Array(manifest.b);
  const have = new Uint8Array(manifest.p);
  const pieces: PieceInfo[] = new Array(manifest.p).fill(null).map(() => ({}));
  let read = 0, refused = 0;
  const spineChunks = Math.ceil((manifest.p * 32) / SPINE_CHUNK);

  const accept = async (w: { i: number; bytes: Uint8Array; sig: string; slot: number }) => {
    if (!spine || w.i >= manifest.p || have[w.i]) return;
    const lh = hex(await leafHash(w.i, w.bytes));
    if (lh !== hex(spine.subarray(w.i * 32, w.i * 32 + 32))) { refused++; return; }
    file.set(w.bytes, w.i * manifest.z);
    have[w.i] = 1; read++;
    pieces[w.i] = { sig: w.sig, slot: w.slot };
  };

  const groups: { s: string; slot: number; m?: string }[][] = [];
  for (let i = 0; i < sigs.length; i += 12) groups.push(sigs.slice(i, i + 12));
  let gi = 0;
  const worker = async () => {
    for (;;) {
      const g = groups[gi++];
      if (!g) return;
      let memos: (string | null)[] = g.map((x) => x.m ?? null);
      if (inList) await sleep(30);
      else for (let a = 0; a < 7; a++) {
        try {
          const j = await (await fetch('/api/pieces?v=2&s=' + g.map((x) => x.s).join(','))).json();
          memos = j.memos ?? [];
          if (j.ok) break;
        } catch { /* retry */ }
        await sleep(1200 * (a + 1));
      }
      for (let k = 0; k < g.length; k++) {
        const p = memos[k] ? parseMemo(memos[k] as string) : null;
        if (!p) continue;
        if (p.k === 'M') manifestOk = manifestOk || (p.manifest.h === manifest.h && p.manifest.s === manifest.s);
        else if (p.k === 'S') {
          if (!spineParts[p.i]) spineParts[p.i] = unb64(p.data);
          if (!spine && spineParts.filter(Boolean).length === spineChunks) {
            const all = new Uint8Array(manifest.p * 32);
            let o = 0;
            for (const c of spineParts) { all.set(c.subarray(0, Math.min(c.length, all.length - o)), o); o += c.length; }
            if (hex(await sha256(all)) === manifest.s) spine = all;
          }
        } else waiting.push({ i: p.i, bytes: unb64(p.data), sig: g[k].s, slot: g[k].slot });
      }
      if (spine) { while (waiting.length) await accept(waiting.shift()!); }
      set({ read, refused, pieces: pieces.slice() });
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  if (spine) { while (waiting.length) await accept(waiting.shift()!); }
  set({ read, refused, pieces: pieces.slice() });
  if (manifestOk && read === manifest.p && hex(await sha256(file)) === manifest.h) {
    // from here on the model in memory is the one that came out of the ledger
    set({ chain: 'sealed', model: loadModel(file), source: 'chain', file });
  } else set({ chain: sigs.length >= manifest.memos ? 'error' : 'reading' });
}

export function useFarwel(): State {
  return useSyncExternalStore(
    (f) => { subs.add(f); start(); return () => { subs.delete(f); }; },
    () => state,
    () => state,
  );
}

// how much of the well is standing, 0..1
export function progress(s: State): number {
  return Math.max(s.read, s.local) / manifest.p;
}

// Checks any file against the sealed model: size, each piece against the spine, then the whole fingerprint.
export type CopyCheck = { ok: boolean; bytes: number; pieces: number; bad: number[]; h: string };
export async function checkCopy(bytes: Uint8Array): Promise<CopyCheck> {
  const d = await describe(bytes, manifest.n);
  const bad: number[] = [];
  const spine = state.leaves;
  for (let i = 0; i < manifest.p; i++) {
    const mine = i < d.pieces.length ? hex(d.spine.subarray(i * 32, i * 32 + 32)) : '';
    if (!spine.length || mine !== spine[i]) bad.push(i);
  }
  const ok = d.manifest.h === manifest.h && d.manifest.s === manifest.s;
  return { ok, bytes: bytes.length, pieces: d.pieces.length, bad: ok ? [] : bad, h: d.manifest.h };
}
