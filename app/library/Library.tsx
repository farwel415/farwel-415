'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useFarwel, checkCopy, type CopyCheck } from '@/lib/store';
import { fmt, short, explorerTx, explorerAddr } from '@/lib/site';
import Mind from '@/components/Mind';
import manifest from '@/lib/manifest.json';

const RINGS = [55, 70, 85, 95, 110];
const FEE = 0.000005;
const shelf = [
  { name: 'Farwel 415', from: 'stories260K', params: '260 K', bytes: manifest.b, now: true },
  { name: 'Farwel 15', from: 'stories15M', params: '15 M', bytes: 15_300_000 },
  { name: 'Farwel 42', from: 'stories42M', params: '42 M', bytes: 42_300_000 },
  { name: 'Farwel 110', from: 'stories110M', params: '110 M', bytes: 110_400_000 },
];
const size = (b: number) => (b < 1e6 ? Math.round(b / 1024) + ' KB' : (b / 1e6).toFixed(1) + ' MB');
const memosFor = (b: number) => { const p = Math.ceil(b / manifest.z); return p + Math.ceil((p * 32) / 704) + 1; };

export default function Library() {
  const s = useFarwel();
  const [sel, setSel] = useState(0);
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const [check, setCheck] = useState<(CopyCheck & { name: string }) | 'busy' | null>(null);
  const [over, setOver] = useState(false);
  const arcs = useMemo(() => {
    const o: string[] = [];
    RINGS.forEach((n, ri) => {
      const r = 62 + ri * 21;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2 - Math.PI / 2 + 0.012, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2 - 0.012;
        o.push(`M${(r * Math.cos(a0)).toFixed(2)} ${(r * Math.sin(a0)).toFixed(2)}A${r} ${r} 0 0 1 ${(r * Math.cos(a1)).toFixed(2)} ${(r * Math.sin(a1)).toFixed(2)}`);
      }
    });
    return o;
  }, []);
  const sealed = s.chain === 'sealed';
  const p = s.pieces[sel];
  const from = sel * manifest.z, to = Math.min(manifest.b, from + manifest.z) - 1;
  const copy = () => navigator.clipboard.writeText(manifest.h).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });

  const keep = () => {
    if (!s.file) return;
    const url = URL.createObjectURL(new Blob([s.file as BlobPart], { type: 'application/octet-stream' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'farwel-415.fwl'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const test = async (f?: File | null) => {
    if (!f) return;
    if (f.size > 4_000_000) { setCheck({ ok: false, bytes: f.size, pieces: 0, bad: [], h: '', name: f.name }); return; }
    setCheck('busy');
    const r = await checkCopy(new Uint8Array(await f.arrayBuffer()));
    setCheck({ ...r, name: f.name });
  };
  const ranges = (a: number[]) => {
    const o: string[] = [];
    for (let i = 0; i < a.length; i++) { let j = i; while (a[j + 1] === a[j] + 1) j++; o.push(j > i ? a[i] + ' to ' + a[j] : String(a[i])); i = j; }
    return o.length > 8 ? o.slice(0, 8).join(', ') + ' and more' : o.join(', ');
  };

  return (
    <div className="page">
      {open && <Mind full onClose={() => setOpen(false)} />}
      <div className="grid2" style={{ marginTop: 10 }}>
        <div>
          <div className="mindwrap">{!open && <Mind />}</div>
          <button className="btn ghost mindopen" onClick={() => setOpen(true)}>Walk through it</button>
        </div>
        <div>
          <h1 style={{ fontSize: 'clamp(30px,4vw,40px)' }}>The library</h1>
          <p className="lede">Each model Farwel adopts is written into the ledger and never removed, so the collection only gets longer. The figures below are read from the ledger by this tab, not by a server of ours.</p>
          <div className="stats">
            <div className="stat"><small>In use today</small><b>Farwel 415</b><span>{size(manifest.b)}, {fmt(manifest.p)} pieces of {manifest.z} bytes</span></div>
            <div className="stat"><small>Checked in this tab</small><b>{fmt(Math.max(s.local, s.read))} / {fmt(manifest.p)}</b><span>{s.refused ? `${s.refused} refused` : 'none refused'}</span></div>
            <div className="stat"><small>Onchain</small><b>{sealed ? 'Sealed' : s.chain === 'reading' || (s.chain === 'error' && s.read > 0) ? `${fmt(s.read)} / ${fmt(manifest.p)}` : s.chain === 'error' ? 'Unreadable now' : 'At launch'}</b><span>{sealed ? `${fmt(manifest.memos)} records, no contract` : s.chain === 'reading' ? 'pieces read back so far' : s.chain === 'error' ? (s.read > 0 ? 'pieces read back; the public node limits requests' : 'the ledger could not be reached') : `${fmt(manifest.memos)} records, about ${(manifest.memos * FEE).toFixed(4)} SOL`}</span></div>
            <div className="stat"><small>Up next</small><b>Farwel 15</b><span>15 MB, about {(memosFor(15_300_000) * FEE).toFixed(2)} SOL to seal</span></div>
          </div>
          <p className="fine" style={{ marginTop: 6 }}>
            Fingerprint <span className="mono">{short(manifest.h, 12, 12)}</span> <button className="copy" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
            {s.address && <><br />Library address <a className="mono" href={explorerAddr(s.address, s.cluster)} target="_blank" rel="noreferrer">{short(s.address, 6, 6)}</a></>}
          </p>
        </div>
      </div>


      <section className="sec">
        <h2>The shelf, and what it costs to extend</h2>
        <p>A piece is one transaction. The fee is the same whatever the piece holds, so the price of keeping a model is just its size.</p>
        <div className="scroll">
          <table className="tbl">
            <thead><tr><th>Model</th><th>Made from</th><th>Weights</th><th>Size</th><th>Transactions</th><th>Fees to seal</th><th /></tr></thead>
            <tbody>
              {shelf.map((m) => {
                const n = m.now ? manifest.memos : memosFor(m.bytes);
                return <tr key={m.name}><td>{m.name}</td><td>{m.from}</td><td>{m.params}</td><td>{size(m.bytes)}</td><td>{fmt(n)}</td><td>{(n * FEE).toFixed(n * FEE < 0.01 ? 4 : 2)} SOL</td><td className={m.now ? 'now' : ''}>{m.now ? (sealed ? 'Sealed' : 'Ready') : 'Queued'}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
        <p className="fine">Source models by Andrej Karpathy, MIT licence. Sizes for the queued ones are estimates at one byte per weight.</p>
      </section>

      <section className="sec">
        <h2>Take your own copy</h2>
        <p>Once this tab has read all {fmt(manifest.p)} pieces back, the file it rebuilt is yours to save. It never passes through a server of ours, and any copy, from anywhere, can be tested here against the sealed fingerprint.</p>
        <div className="copies">
          <div className="copybox">
            <b>Keep a copy</b>
            <span>{sealed ? `${size(manifest.b)}, rebuilt from ${fmt(manifest.p)} pieces read in this tab` : s.chain === 'error' ? 'The ledger could not be read just now. Reload to try again.' : s.chain === 'unsealed' ? 'Ready as soon as the pieces are in the ledger.' : `Reading the ledger, ${fmt(s.read)} of ${fmt(manifest.p)} pieces`}</span>
            <button className="btn" onClick={keep} disabled={!s.file}>Save farwel-415.fwl</button>
          </div>
          <label className={'copybox drop' + (over ? ' over' : '')} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); test(e.dataTransfer.files[0]); }}>
            <b>Test a copy</b>
            <span>Drop a file here or choose one. It is read in this tab and sent nowhere.</span>
            <input type="file" onChange={(e) => { test(e.target.files?.[0]); e.target.value = ''; }} />
            <i className="btn ghost">Choose a file</i>
          </label>
        </div>
        <div aria-live="polite">
          {check === 'busy' && <p className="fine">Hashing each piece…</p>}
          {check && check !== 'busy' && (check.ok
            ? <p className="copyres yes"><b>Accepted.</b> {check.name} is the sealed model: {fmt(check.pieces)} of {fmt(manifest.p)} pieces match and the fingerprint is <span className="mono">{short(check.h, 10, 10)}</span>.</p>
            : <p className="copyres no"><b>Refused.</b> {check.name} is not the sealed model. {check.bytes !== manifest.b ? `It holds ${fmt(check.bytes)} bytes where ${fmt(manifest.b)} are expected. ` : ''}{check.bad.length && check.bad.length < manifest.p ? `${fmt(manifest.p - check.bad.length)} pieces match, ${fmt(check.bad.length)} do not: ${check.bad.length === 1 ? 'piece' : 'pieces'} ${ranges(check.bad)}.` : check.pieces ? 'No piece of it matches the spine.' : ''}</p>)}
        </div>
      </section>

      <Link href="/proof" className="card">
        <span><b>Replay a line</b><span>Run one of Farwel’s lines again and compare it token by token</span></span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16M14 6l6 6-6 6" /></svg>
      </Link>
    </div>
  );
}
