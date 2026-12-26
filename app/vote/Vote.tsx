'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import KeyMark from '@/components/KeyMark';
import { castVote, connect } from '@/lib/keep';
import { VOTES, type Choice } from '@/lib/format';
import { fmt, short, explorerTx, explorerAddr } from '@/lib/site';
import manifest from '@/lib/manifest.json';

const models: { id: Choice; name: string; from: string; params: string; bytes: number; what: string }[] = [
  { id: '15', name: 'Farwel 15', from: 'stories15M', params: '15 M', bytes: 15_300_000, what: 'Stories that hold a plot from the first sentence to the last.' },
  { id: '42', name: 'Farwel 42', from: 'stories42M', params: '42 M', bytes: 42_300_000, what: 'Richer wording, and characters that stay themselves.' },
  { id: '110', name: 'Farwel 110', from: 'stories110M', params: '110 M', bytes: 110_400_000, what: 'The largest of the family. Longer stories that keep to their subject.' },
];
const pieces = (b: number) => { const p = Math.ceil(b / manifest.z); return p + Math.ceil((p * 32) / 704) + 1; };

type Count = { weight: Record<Choice, number>; total: number; you: { weight: number | null; ballot: { m: Choice; sig: string } | null } | null };

export default function Vote() {
  const [c, setC] = useState<Count | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const [st, setSt] = useState<{ k: 'idle' | 'busy' | 'done' | 'err'; id?: Choice; v?: string }>({ k: 'idle' });

  const load = useCallback((w: string | null) => fetch('/api/vote' + (w ? '?w=' + w : ''), { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j.weight) setC(j); }).catch(() => {}), []);
  useEffect(() => { load(null); }, [load]);

  const fail = (e: unknown) => {
    const m = (e as Error).message;
    setSt({ k: 'err', v: m === 'nowallet' ? 'No wallet in this browser. Open the page inside a wallet to vote.' : m === 'nochain' ? 'The chain could not be reached. Try again in a moment.' : 'Nothing was signed, so nothing was counted.' });
  };
  const show = async () => { try { const w = await connect(); setWho(w); setSt({ k: 'idle' }); load(w); } catch (e) { fail(e); } };
  const vote = async (id: Choice) => {
    setSt({ k: 'busy', id });
    try {
      const r = await castVote(id);
      setWho(r.who); setSt({ k: 'done', id, v: r.sig });
      // the count reads the ledger, so the new ballot shows once its block is confirmed
      setTimeout(() => load(r.who), 9000); setTimeout(() => load(r.who), 40000);
    } catch (e) { fail(e); }
  };

  const mine = c?.you?.ballot?.m ?? (st.k === 'done' ? st.id : undefined);
  return (
    <div className="page">
      <h1>The next model</h1>
      <p className="lede">Three open models wait for a place in the ledger. Wallets that hold $F415 decide which one is sealed first.</p>

      <div className="ballot">
        {models.map((m) => {
          const share = c && c.total > 0 ? (c.weight[m.id] / c.total) * 100 : 0;
          return (
            <div key={m.id} className={'choice' + (mine === m.id ? ' mine' : '')}>
              <div className="chead">
                <h3><KeyMark />{m.name}</h3>
                <span className="mono">{c && c.total > 0 ? share.toFixed(1) + ' %' : '–'}</span>
              </div>
              <div className="cbar" role="img" aria-label={`${m.name}: ${share.toFixed(1)} percent of the weight counted`}><i style={{ width: share + '%' }} /></div>
              <p>{m.what}</p>
              <dl>
                <div><dt>Open weights</dt><dd>{m.from}</dd></div>
                <div><dt>Parameters</dt><dd>{m.params}</dd></div>
                <div><dt>Records to seal</dt><dd>{fmt(pieces(m.bytes))}</dd></div>
              </dl>
              <button className="cgo" onClick={() => vote(m.id)} disabled={st.k === 'busy'}>
                {st.k === 'busy' && st.id === m.id ? 'Waiting for your wallet…' : mine === m.id ? 'Your ballot' : 'Vote for ' + m.name}
              </button>
            </div>
          );
        })}
      </div>

      <div className="yours">
        {st.k === 'done' && <span className="kept">Ballot recorded in the ledger. <a href={explorerTx(st.v!, 'mainnet-beta')} target="_blank" rel="noreferrer">See the record</a>. It joins the count once its block is confirmed.</span>}
        {st.k === 'err' && <span className="kepterr">{st.v}</span>}
        {who
          ? <span>Wallet {short(who)} holds <b>{c?.you?.weight == null ? '…' : fmt(Math.floor(c.you.weight))} $F415</b>. That is the weight of its ballot.</span>
          : <button className="copy" onClick={show}>See what your wallet weighs</button>}
      </div>

      <section className="sec">
        <h2><KeyMark />How the count works</h2>
        <ul className="rules">
          <li><b>One wallet, one ballot.</b> Vote again and the newer ballot replaces the older one.</li>
          <li><b>Weight is what the wallet holds.</b> The balance is read from the chain each time the count is made, so tokens that move take their weight with them and can never count twice.</li>
          <li><b>Nothing is locked or spent.</b> A ballot is a signed memo that sends nothing. The only cost is the network fee.</li>
          <li><b>The count is public.</b> Every ballot sits at one keyless address, <a className="mono" href={explorerAddr(VOTES, 'mainnet-beta')} target="_blank" rel="noreferrer">{short(VOTES, 6, 6)}</a>. Anyone can list it and add the balances up again.</li>
          <li><b>The ballot closes when the next sealing starts.</b> The count is read at that block, the block is published, and the model in front is the one that gets sealed. The other two go back to the vote.</li>
        </ul>
      </section>

      <Link href="/builders/docs" className="card">
        <span><b>Read the ballot format</b><span>One record, one address, counted by anyone</span></span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16M14 6l6 6-6 6" /></svg>
      </Link>
    </div>
  );
}
