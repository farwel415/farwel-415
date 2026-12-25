import type { Metadata } from 'next';
import Link from 'next/link';
import Relic from '@/components/Relic';
export const metadata: Metadata = { title: 'Builders', description: 'Build on a model that cannot change under you: the documentation, and a launchpad on the way.' };

export default function Builders() {
  return (
    <div className="page">
      <h1>Builders</h1>
      <p className="lede">Farwel’s weights are sealed and nobody can edit them, us included. Read them, run them and ship on top of them: there is no key to request and no account to open.</p>
      <div className="doors">
        <Link href="/builders/docs" className="door">
          <Relic kind="book" label="An open porcelain book with the golden key floating over it" />
          <span className="doorhead"><b>Documentation</b><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16M14 6l6 6-6 6" /></svg></span>
          <span className="doortext">How the model is laid out in the ledger, and how to run it in your own code.</span>
        </Link>
        <div className="door soon">
          <Relic kind="pad" label="A launch pad in night blue, with something on it that has not left yet" />
          <span className="doorhead"><b>Launchpad</b><i>In the works</i></span>
          <span className="doortext">A shelf for projects built on Farwel, where people can come across them.</span>
        </div>
      </div>
    </div>
  );
}
