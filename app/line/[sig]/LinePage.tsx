'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFarwel } from '@/lib/store';
import { encode, generate, pieceBytes } from '@/lib/engine';
import { seedFor, tokensHash, proofQuery } from '@/lib/format';
import { fmt, short, explorerTx, explorerAddr } from '@/lib/site';
import type { KeptLine } from '@/lib/chain';
import manifest from '@/lib/manifest.json';

// asks the server again every few seconds until the record is confirmed
export function Soon() {
  const r = useRouter();
  useEffect(() => { let n = 0; const t = setInterval(() => { if (++n > 12) clearInterval(t); else r.refresh(); }, 5000); return () => clearInterval(t); }, [r]);
  return null;
}

const day = (t: number) => new Date(t * 1000).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

export default function LinePage({ l }: { l: KeptLine }) {
  const s = useFarwel();
  const [out, setOut] = useState<{ text: string; n: number; ok: boolean; ms: number } | null>(null);
  const [copied, setCopied] = useState(false);

  // the page holds no text of its own: the line is written again here, from the model and the record
  useEffect(() => {
    if (!s.model) return;
    const m = s.model;
    let live = true;
    (async () => {
      const t0 = performance.now();
      const seed = await seedFor(manifest.h, l.line);
      const toks: number[] = [], bytes: number[] = [];
      let prev = 0;
      for (const t of generate(m, encode(m, l.line.q), { temp: l.line.t, topP: l.line.p, max: l.line.n, seed })) {
        toks.push(t);
        for (const b of pieceBytes(m, prev, t)) bytes.push(b);
        prev = t;
      }
      const ok = (await tokensHash(toks)) === l.o;
      if (live) setOut({ text: new TextDecoder().decode(new Uint8Array(bytes)), n: toks.length, ok, ms: performance.now() - t0 });
    })();
    return () => { live = false; };
  }, [s.model, l]);

  const copy = () => navigator.clipboard.writeText(location.href).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  return (
    <div className="page">
      <article className="oneline">
        <p className="line-q">The words given: “{l.line.q}”</p>
        <p className="line-a big">{out ? (out.ok ? <><span style={{ color: 'var(--mute)' }}>{l.line.q}</span>{out.text}</> : '') : 'Waking the model…'}</p>
        <div className={'verdict' + (out?.ok ? ' good' : '')}>
          <div>
            <b>{!out ? 'Writing it again in your tab' : out.ok ? 'Every token matches the record' : 'This record does not hold'}</b>
            <p>
              {!out && 'Nothing on this page is stored text. Your browser reads the model from the ledger and writes the line from its record.'}
              {out?.ok && `Written again here in ${(out.ms / 1000).toFixed(1)} s: ${out.n} tokens, the same as the receipt kept in the ledger.`}
              {out && !out.ok && 'Written again here, the tokens differ from the receipt in the record, so the line is not shown.'}
            </p>
          </div>
          <Link className="btn" href={'/proof?' + proofQuery(l.line, l.o)}>Replay it token by token</Link>
        </div>
        <dl className="facts">
          <div><dt>Kept by</dt><dd><a className="mono" href={explorerAddr(l.by, 'mainnet-beta')} target="_blank" rel="noreferrer">{short(l.by, 4, 4)}</a></dd></div>
          {l.at && <div><dt>Kept on</dt><dd>{day(l.at)}</dd></div>}
          <div><dt>Seed block</dt><dd>slot {fmt(l.line.slot)}</dd></div>
          <div><dt>Receipt</dt><dd className="mono">{l.o}</dd></div>
          <div><dt>Record</dt><dd><a className="mono" href={explorerTx(l.sig, 'mainnet-beta')} target="_blank" rel="noreferrer">{short(l.sig, 6, 6)}</a></dd></div>
        </dl>
        <button className="copy" onClick={copy}>{copied ? 'Copied' : 'Copy the link to this page'}</button>
      </article>
      <Link href="/proof#try" className="card">
        <span><b>Write a line of your own</b><span>Start a sentence, sign it, and it gets a page like this one</span></span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16M14 6l6 6-6 6" /></svg>
      </Link>
    </div>
  );
}
