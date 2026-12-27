import type { Metadata } from 'next';
import { lineKept } from '@/lib/chain';
import LinePage, { Soon } from './LinePage';

type P = { params: Promise<{ sig: string }> };
const SIG = /^[1-9A-HJ-NP-Za-km-z]{80,90}$/;

async function read(sig: string) {
  if (!SIG.test(sig)) return { k: 'none' as const };
  try { const l = await lineKept(sig); return l ? { k: 'ok' as const, l } : { k: 'none' as const }; }
  catch { return { k: 'soon' as const }; }
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const r = await read((await params).sig);
  if (r.k !== 'ok') return { title: 'A kept line' };
  const t = `“${r.l.line.q}…”`;
  return { title: t, description: 'A line Farwel 415 wrote, kept in the ledger. Your browser writes it again and checks every token.', openGraph: { title: t + ' · Farwel 415' } };
}

export default async function Page({ params }: P) {
  const r = await read((await params).sig);
  if (r.k === 'ok') return <LinePage l={r.l} />;
  return (
    <div className="page">
      <h1>{r.k === 'soon' ? 'This line is on its way' : 'No kept line here'}</h1>
      <p className="lede">{r.k === 'soon' ? 'The record was sent a moment ago and the chain has not confirmed it yet. This page looks again by itself.' : 'This address does not point to a line kept in the ledger.'}</p>
      {r.k === 'soon' && <Soon />}
    </div>
  );
}
