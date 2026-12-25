import Link from 'next/link';
import Mark from './Mark';
import { X_URL, GITHUB_URL } from '@/lib/site';

const explore = [['/', 'Letter'], ['/library', 'Library'], ['/roadmap', 'Roadmap'], ['/proof', 'Verify'], ['/builders', 'Builders'], ['/builders/docs', 'Documentation']];
const records = [['/library', 'Fingerprint'], ['/proof', 'Replay a line'], ['/proof#try', 'Write a line']];
const sources = [
  ['Story models', 'Andrej Karpathy', 'MIT licence', 'https://huggingface.co/karpathy/tinyllamas'],
  ['TinyStories', 'Ronen Eldan and Yuanzhi Li', 'Paper, 2023', 'https://arxiv.org/abs/2305.07759'],
  ['stories260K, the base of Farwel 415', 'Andrej Karpathy', 'MIT licence', 'https://huggingface.co/karpathy/tinyllamas/tree/main/stories260K'],
];

export default function Footer() {
  return (
    <footer className="foot"><div className="footin">
      <div className="footgrid">
        <div className="footme">
          <Link href="/" className="brand" aria-label="Farwel 415, home"><Mark size={36} /><span>Farwel 415</span></Link>
          <p>A small open model written into the ledger, so that what was given cannot be withdrawn.</p>
        </div>
        <nav aria-label="Explore">
          <b>Pages</b>
          {explore.map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}
          {X_URL && <a href={X_URL} target="_blank" rel="noreferrer">Farwel on X</a>}
          {GITHUB_URL && <a href={GITHUB_URL} target="_blank" rel="noreferrer">Source on GitHub</a>}
        </nav>
        <nav aria-label="Records">
          <b>Records</b>
          {records.map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}
        </nav>
        <div className="footsrc">
          <b>Credits</b>
          {sources.map(([name, by, kind, href]) => (
            <a key={name} href={href} target="_blank" rel="noreferrer">
              <span><i>{name}</i><small>{by}</small></span><em>{kind}</em>
            </a>
          ))}
        </div>
      </div>
      <div className="footend"><span>© 2026 Farwel</span><span>Everything shown here is read from the ledger by your own browser.</span></div>
    </div></footer>
  );
}
