'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useFarwel } from '@/lib/store';
import { encode, generate, pieceBytes } from '@/lib/engine';
import { seedFor, tokensHash, proofQuery, type Line } from '@/lib/format';
import { fmt } from '@/lib/site';
import Keep from '@/components/Keep';
import manifest from '@/lib/manifest.json';

export default function Try({ initial = 'Once upon a time', max = 48, big = false }: { initial?: string; max?: number; big?: boolean }) {
  const s = useFarwel();
  const [q, setQ] = useState(initial);
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ line: Line; o: string; n: number; ms: number } | null>(null);
  const [note, setNote] = useState('');
  const run = useRef(0);

  const go = async () => {
    const prompt = q.trim().slice(0, 200);
    if (!s.model || !prompt || busy) return;
    const id = ++run.current;
    setBusy(true); setOut(''); setDone(null); setNote('');
    let slot = 0, bh = '';
    try {
      const j = await (await fetch('/api/slot')).json();
      if (!j.blockhash) throw new Error();
      slot = j.slot; bh = j.blockhash;
    } catch { setNote('The chain could not be reached, so this line has no block behind it yet. Try again in a moment.'); setBusy(false); return; }
    const line: Line = { q: prompt, slot, bh, t: 80, p: 90, n: max };
    const seed = await seedFor(manifest.h, line);
    const model = s.model;
    const it = generate(model, encode(model, prompt), { temp: line.t, topP: line.p, max: line.n, seed });
    const toks: number[] = [], bytes: number[] = [];
    const t0 = performance.now();
    let prev = 0;
    const dec = new TextDecoder();
    await new Promise<void>((res) => {
      const step = () => {
        if (run.current !== id) return res();
        const r = it.next();
        if (r.done) return res();
        toks.push(r.value);
        for (const b of pieceBytes(model, prev, r.value)) bytes.push(b);
        prev = r.value;
        setOut(dec.decode(new Uint8Array(bytes)));
        setTimeout(step, 34);
      };
      step();
    });
    if (run.current !== id) return;
    setDone({ line, o: await tokensHash(toks), n: toks.length, ms: performance.now() - t0 });
    setBusy(false);
  };

  return (
    <div className={'try' + (big ? ' big' : '')}>
      <div className="tryline">
        <span className="q">“</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} maxLength={200} spellCheck={false} aria-label="The start of a sentence for Farwel to continue" />
        <span className="q">”</span>
        <button onClick={go} disabled={!s.model || busy}>{!s.model ? 'Waking…' : busy ? 'Writing…' : 'Continue'}</button>
      </div>
      {(out || busy) && <p className="said"><span className="you">{q.trim()}</span>{out}{busy && <i className="caret" />}</p>}
      {note && <p className="fine">{note}</p>}
      {done && (
        <p className="fine">
          {done.n} tokens, written in your browser from {s.source === 'chain' ? 'the pieces read off the chain' : 'the checked copy'}, seeded by slot {fmt(done.line.slot)}.{' '}
          <Link href={'/proof?' + proofQuery(done.line, done.o)}>Check this line</Link>{' '}<Keep line={done.line} o={done.o} />
        </p>
      )}
    </div>
  );
}
