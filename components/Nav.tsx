'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import Mark from './Mark';
import { CA, X_URL, short } from '@/lib/site';

const links = [['/', 'Letter'], ['/library', 'Library'], ['/proof', 'Verify'], ['/roadmap', 'Roadmap'], ['/builders', 'Builders']];

export default function Nav() {
  const path = usePathname();
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const copy = () => {
    if (!CA) { setOpen((o) => !o); return; }
    navigator.clipboard.writeText(CA).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); });
  };
  return (
    <header className="nav"><div className="navin">
      <Link href="/" className="brand" aria-label="Farwel 415, home"><Mark size={36} /><span>Farwel 415</span></Link>
      <nav>
        {links.map(([h, l]) => <Link key={h} href={h} className={path === h ? 'on' : ''}>{l}</Link>)}
        {X_URL && <a href={X_URL} target="_blank" rel="noreferrer" aria-label="Farwel on X"><svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M18.9 2H22l-7 8 8.2 12h-6.4l-5-7.3L5.4 22H2.3l7.5-8.6L2 2h6.6l4.5 6.7zm-1.1 18h1.7L7.3 3.8H5.5z" /></svg></a>}
        <span className="tok">
          <button onClick={copy} title={CA || 'Not launched yet'}>{copied ? 'Copied' : '$FARWEL'}</button>
          {open && !CA && <span className="tip">The token is not launched yet. Its address will be copied from here.</span>}
          {CA && <span className="tip quiet">{short(CA, 4, 4)}</span>}
        </span>
      </nav>
    </div></header>
  );
}
