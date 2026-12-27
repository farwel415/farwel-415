'use client';
import { useEffect, useMemo, useRef, useState, useId } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useFarwel } from '@/lib/store';
import { encode, generate, pieceBytes } from '@/lib/engine';
import { seedFor, tokensHash, proofQuery, readProofQuery, type Line } from '@/lib/format';
import { fmt, short, explorerTx } from '@/lib/site';
import Keep from '@/components/Keep';
import { keptLines } from '@/lib/keep';
import Try from '@/components/Try';
import manifest from '@/lib/manifest.json';
import lines from '@/lib/lines.json';

type Tok = { text: string; state: '' | 'ok' };
type Shown = Line & { o: string; text: string; sig?: string };
type Verdict = { kind: 'idle' | 'running' | 'match' | 'differ'; block?: 'ok' | 'bad' | 'unknown'; ms?: number };

// The small key: the same key as the picture, drawn as solid shapes so no line can run past another.
// The bow is one closed five-petal outline; shaft, collar and bit are filled and sit under it.
const BOW = (() => {
  const cx = 12, cy = 8.6, d = 4.3, r = 3.1, v = 5.27, f = (n: number) => n.toFixed(2);
  const pt = (deg: number) => { const t = (deg * Math.PI) / 180; return f(cx + v * Math.cos(t)) + ' ' + f(cy + v * Math.sin(t)); };
  let p = 'M' + pt(-126);
  for (let k = 0; k < 5; k++) p += 'A' + r + ' ' + r + ' 0 1 1 ' + pt(-54 + 72 * k);
  return p + 'Z';
})();
const TINT: Record<string, [number, string][]> = {
  bow: [[0, '#f3d588'], [0.34, '#c9953d'], [0.56, '#6b7090'], [1, '#3c4362']],
  stem: [[0, '#3c4362'], [0.34, '#6b7090'], [0.56, '#e6dcc4'], [1, '#f7f1e3']],
  all: [[0, '#f7f1e3'], [0.6, '#e6dcc4'], [1, '#c9bb9b']],
  gold: [[0, '#f6dc96'], [0.5, '#d9a441'], [1, '#b47f2c']],
  none: [[0, '#5a6182'], [1, '#353b58']],
};
function KeyMark({ part }: { part: 'bow' | 'stem' | 'all' | 'gold' | 'none' }) {
  const id = 'k' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg className={'kmark ' + part} viewBox="0 0 24 40" width="24" height="40" aria-hidden="true">
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="12" y1="0" x2="12" y2="40">
          {TINT[part].map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
        </linearGradient>
      </defs>
      <g fill={'url(#' + id + ')'}>
        <rect x="11.05" y="13.4" width="1.9" height="25.4" rx="0.95" />
        <rect x="9.5" y="15.6" width="5" height="2" rx="1" />
        <rect x="10.1" y="18.4" width="3.8" height="1.3" rx="0.65" />
        <path d="M12.5 28.6h5.1a.9.9 0 0 1 .9.9v1.3a.9.9 0 0 1-.9.9h-1.5v1.3h1.5a.9.9 0 0 1 .9.9v1.3a.9.9 0 0 1-.9.9h-5.1z" />
      </g>
      <path d={BOW} fill="none" stroke={'url(#' + id + ')'} strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

export default function Proof() {
  const s = useFarwel();
  const sp = useSearchParams();
  const fromLink = useMemo(() => readProofQuery(new URLSearchParams(sp.toString())), [sp]);
  const [kept, setKept] = useState<Shown[]>([]);
  const list: Shown[] = kept.length ? kept : lines;
  const current: { line: Line; o: string } = fromLink ?? { line: lines[0], o: lines[0].o };
  const key = proofQuery(current.line, current.o);
  const [toks, setToks] = useState<Tok[]>([]);
  const [v, setV] = useState<Verdict>({ kind: 'idle' });
  const [copied, setCopied] = useState(false);
  const run = useRef(0);

  // write the line once, quietly, so there is something to read before any check
  useEffect(() => {
    run.current++;
    setV({ kind: 'idle' });
    if (!s.model) { setToks([]); return; }
    let live = true;
    (async () => {
      const m = s.model!;
      const seed = await seedFor(manifest.h, current.line);
      const out: Tok[] = [];
      let prev = 0;
      const dec = new TextDecoder();
      for (const t of generate(m, encode(m, current.line.q), { temp: current.line.t, topP: current.line.p, max: current.line.n, seed })) {
        out.push({ text: dec.decode(new Uint8Array(pieceBytes(m, prev, t))), state: '' });
        prev = t;
      }
      if (live) setToks(out);
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, s.model]);

  // the lines people kept in the ledger: each one is written again here, and shown only if its tokens match its receipt
  useEffect(() => {
    if (!s.model) return;
    const m = s.model;
    let live = true;
    (async () => {
      let got: { line: Line; o: string; sig: string }[] = [];
      try { got = await keptLines(); } catch { return; }
      const out: Shown[] = [];
      const dec = new TextDecoder();
      for (const k of got.slice(0, 14)) {
        await new Promise((r) => setTimeout(r, 30));
        if (!live) return;
        const seed = await seedFor(manifest.h, k.line);
        const toks: number[] = [], bytes: number[] = [];
        let prev = 0;
        for (const t of generate(m, encode(m, k.line.q), { temp: k.line.t, topP: k.line.p, max: k.line.n, seed })) {
          toks.push(t);
          for (const b of pieceBytes(m, prev, t)) bytes.push(b);
          prev = t;
        }
        if ((await tokensHash(toks)) !== k.o) continue;
        out.push({ ...k.line, o: k.o, text: dec.decode(new Uint8Array(bytes)), sig: k.sig });
        if (live) setKept([...out]);
      }
    })();
    return () => { live = false; };
  }, [s.model]);
  const record = kept.find((l) => proofQuery(l, l.o) === key)?.sig;

  const check = async () => {
    if (!s.model) return;
    const id = ++run.current;
    const m = s.model;
    setV({ kind: 'running' });
    setToks((t) => t.map((x) => ({ ...x, state: '' })));
    const t0 = performance.now();
    const blockP = fetch('/api/block?slot=' + current.line.slot).then((r) => r.json()).then((j) => (j.blockhash ? (j.blockhash === current.line.bh ? 'ok' : 'bad') : 'unknown') as 'ok' | 'bad' | 'unknown').catch(() => 'unknown' as const);
    const seed = await seedFor(manifest.h, current.line);
    const it = generate(m, encode(m, current.line.q), { temp: current.line.t, topP: current.line.p, max: current.line.n, seed });
    const got: number[] = [];
    await new Promise<void>((res) => {
      const step = () => {
        if (run.current !== id) return res();
        const r = it.next();
        if (r.done) return res();
        const i = got.length;
        got.push(r.value);
        setToks((t) => t.map((x, k) => (k === i ? { ...x, state: 'ok' } : x)));
        setTimeout(step, 40);
      };
      step();
    });
    if (run.current !== id) return;
    const o = await tokensHash(got);
    const block = await blockP;
    setV({ kind: o === current.o && block !== 'bad' ? 'match' : 'differ', block, ms: performance.now() - t0 });
  };

  const link = typeof window === 'undefined' ? '' : `${location.origin}/proof?${key}`;
  const copy = () => navigator.clipboard.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  const text = toks.map((t) => t.text).join('');
  const readN = useMemo(() => (s.model ? encode(s.model, current.line.q).length : 0), [s.model, current.line.q]);
  const okN = v.kind === 'match' ? toks.length : toks.filter((t) => t.state === 'ok').length;

  return (
    <div className="page">
      <div className="grid2" style={{ marginTop: 10 }}>
        <div>
          <p className="line-q">The words given: “{current.line.q}”</p>
          <p className="line-a">{text ? <><span style={{ color: 'var(--mute)' }}>{current.line.q}</span>{text}</> : s.model ? '' : 'Waking the model…'}</p>
          <div className={'proofimg' + (v.kind === 'match' ? ' ok' : '')}><img src="/proof-key.webp" alt="A porcelain key standing in its lock, a line of gold light in the keyhole." width={1288} height={719} /></div>
          <div className="gkey">
            <span><KeyMark part="bow" /><em><b>The model</b>{fmt(manifest.p)} pieces</em></span>
            <span><KeyMark part="stem" /><em><b>The prompt</b>{readN || '…'} tokens given</em></span>
            <span><KeyMark part="all" /><em><b>The answer</b>{v.kind === 'running' ? `${okN} of ${toks.length} match` : `${toks.length} tokens`}</em></span>
          </div>
          <div className="verdict">
            <div>
              <b>{v.kind === 'idle' ? 'Waiting for a replay' : v.kind === 'running' ? 'Running it again…' : v.kind === 'match' ? 'Every token matches' : 'This is not what Farwel wrote'}</b>
              <p>
                {v.kind === 'idle' && 'Your browser can run the model again and compare each token with the receipt in this link.'}
                {v.kind === 'running' && 'Same pieces, same words in, same block as seed.'}
                {v.kind === 'match' && `Rerun here in ${((v.ms ?? 0) / 1000).toFixed(1)} s. ${v.block === 'ok' ? `The chain does hold that blockhash at slot ${fmt(current.line.slot)}.` : 'The tokens match the receipt; the seed block could not be looked up just now.'}`}
                {v.kind === 'differ' && (v.block === 'bad' ? 'The blockhash in this link is not the one the chain holds for that slot.' : 'The rerun gives other tokens than the receipt in this link. Somebody changed the link.')}
              </p>
            </div>
            <button className="btn" onClick={check} disabled={!s.model || v.kind === 'running'}>Replay it</button>
          </div>
          <div className="meta">
            <span>Farwel 415</span>
            <span>Seed: slot {fmt(current.line.slot)}</span>
            <span className="mono">{short(current.line.bh, 6, 6)}</span>
            <span>{toks.length} tokens</span>
            <span>receipt <span className="mono">{current.o}</span></span>
            <button className="copy" onClick={copy}>{copied ? 'Copied' : 'Copy the proof link'}</button>
            {record ? <><a className="copy" href={explorerTx(record, 'mainnet-beta')} target="_blank" rel="noreferrer">Kept in the ledger</a><Link className="copy" href={'/line/' + record}>Its own page</Link></> : <Keep key={key} line={current.line} o={current.o} />}
          </div>
        </div>
        <div>
          <h1 style={{ fontSize: 'clamp(28px,3.4vw,36px)' }}>Replay any line</h1>
          <p className="lede" style={{ fontSize: 17 }}>A line is fixed by four things: the model’s fingerprint, the words given, the settings, and one block of the chain. Anyone holding them gets the same tokens.</p>
          <p className="fine">{kept.length ? 'Lines people kept in the ledger. Each one was written again in this tab before it was shown.' : 'Lines written at the sealing.'}</p>
          <div className="lines">
            {list.map((l) => {
              const k = proofQuery(l, l.o);
              return (
                <Link key={l.slot + l.o} href={'/proof?' + k} scroll={false} className={k === key ? 'on' : ''}>
                  <KeyMark part={k === key ? (v.kind === 'match' ? 'gold' : 'all') : 'none'} />
                  <span><b>{l.q}{l.text}</b>
                  <small>Slot {fmt(l.slot)}{kept.length ? ', kept in the ledger' : ''}{k === key && v.kind === 'match' ? ', checked' : ''}</small></span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <section className="sec" id="try">
        <h2>Write a line</h2>
        <p>Start a sentence. Farwel takes the newest finalized block as its seed, writes in this tab, and hands you a link that anyone can check. Sign it with your wallet and the line stays in the ledger, listed above for everyone, with a page of its own to share.</p>
        <div style={{ maxWidth: 640 }}><Try initial="The little well was" max={60} /></div>
      </section>

      <Link href="/builders/docs" className="card">
        <span><b>Documentation</b><span>How it is stored, how to read it back, how to rerun a line</span></span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16M14 6l6 6-6 6" /></svg>
      </Link>
    </div>
  );
}
