'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import Mark from './Mark';
import { CA, X_URL, GITHUB_URL, short } from '@/lib/site';

const links = [['/', 'Letter'], ['/library', 'Library'], ['/proof', 'Verify'], ['/vote', 'Vote'], ['/roadmap', 'Roadmap'], ['/builders', 'Builders']];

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
        {GITHUB_URL && <a href={GITHUB_URL} target="_blank" rel="noreferrer" aria-label="Farwel on GitHub"><svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M12 1.5a10.5 10.5 0 0 0-3.32 20.46c.53.1.72-.23.72-.5v-1.96c-2.92.63-3.54-1.24-3.54-1.24-.48-1.21-1.17-1.54-1.17-1.54-.95-.65.07-.64.07-.64 1.05.08 1.61 1.08 1.61 1.08.94 1.6 2.46 1.14 3.06.87.1-.68.37-1.14.66-1.4-2.33-.27-4.78-1.17-4.78-5.19 0-1.15.41-2.08 1.08-2.82-.11-.26-.47-1.33.1-2.78 0 0 .88-.28 2.89 1.08a10 10 0 0 1 5.26 0c2-1.36 2.88-1.08 2.88-1.08.58 1.45.22 2.52.11 2.78.67.74 1.08 1.67 1.08 2.82 0 4.03-2.46 4.92-4.8 5.18.38.33.72.97.72 1.96v2.9c0 .28.19.61.73.5A10.5 10.5 0 0 0 12 1.5z" /></svg></a>}
        <span className="tok">
          <button onClick={copy} title={CA || 'Not launched yet'}>{copied ? 'Copied' : '$F415'}</button>
          {open && !CA && <span className="tip">The token is not launched yet. Its address will be copied from here.</span>}
          {CA && <span className="tip quiet">{short(CA, 4, 4)}</span>}
        </span>
      </nav>
    </div></header>
  );
}
