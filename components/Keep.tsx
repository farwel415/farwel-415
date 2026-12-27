'use client';
import { useState } from 'react';
import Link from 'next/link';
import { keepLine } from '@/lib/keep';
import { explorerTx } from '@/lib/site';
import type { Line } from '@/lib/format';

export default function Keep({ line, o }: { line: Line; o: string }) {
  const [st, setSt] = useState<{ k: 'idle' | 'busy' | 'kept' | 'err'; v?: string }>({ k: 'idle' });
  const go = async () => {
    setSt({ k: 'busy' });
    try { setSt({ k: 'kept', v: await keepLine(line, o) }); }
    catch (e) {
      const m = (e as Error).message;
      setSt({ k: 'err', v: m === 'nowallet' ? 'No wallet in this browser. Open the page inside a wallet to keep a line.' : m === 'nochain' ? 'The chain could not be reached. Try again in a moment.' : 'Nothing was signed, so nothing was kept.' });
    }
  };
  if (st.k === 'kept') return <span className="kept">Kept in the ledger. <a href={explorerTx(st.v!, 'mainnet-beta')} target="_blank" rel="noreferrer">See the record</a> or <Link href={"/line/" + st.v}>open its page</Link>.</span>;
  return (
    <>
      <button className="copy" onClick={go} disabled={st.k === 'busy'}>{st.k === 'busy' ? 'Waiting for your wallet…' : 'Keep this line in the ledger'}</button>
      {st.k === 'err' && <span className="kepterr">{st.v}</span>}
    </>
  );
}
