import type { Metadata } from 'next';
import Link from 'next/link';
import Road from '@/components/Road';
import Vignette from '@/components/Vignette';
export const metadata: Metadata = { title: 'Where this goes', description: 'What Farwel has built, what is next, and what is still far away.' };

type Step = { title: string; state: 'done' | 'here' | 'next'; items: [string, boolean][] };
const steps: Step[] = [
  { title: 'Groundwork', state: 'done', items: [['Whole-number engine', true], ['FWL1 file format', true], ['Sealing tool', true], ['Reader and proof links', true]] },
  { title: '1. Sealing Farwel 415', state: 'done', items: [['Fingerprint fixed', true], ['Mainnet dry run', true], ['Seal 415 pieces', true], ['Site reads from chain', true], ['Take and test a copy', true]] },
  { title: '2. Source made public', state: 'done', items: [['Engine source', true], ['Sealing tool', true], ['Terminal reader', true]] },
  { title: '3. Lines that stay', state: 'done', items: [['Seal a line from your wallet', true], ['Public feed of lines', true], ['Rerun any of them', true], ['A page for each line', true]] },
  { title: '4. Larger models', state: 'here', items: [['Holders pick the first', true], ['Farwel 15', false], ['Farwel 42', false], ['Farwel 110', false], ['Faster engine', false]] },
  { title: '5. A library for all', state: 'next', items: [['Anyone seals a model', false], ['Each model gets its page', false], ['Holders choose the next one', true]] },
];

export default function Roadmap() {
  return (
    <div className="page">
      <h1>Where this goes</h1>
      <p className="lede">The figure marks the step in progress. Last revised December 27, 2026.</p>
      <div className="roadwrap"><div className="roadin">
      <Road states={steps.map((s) => s.state)} label="Six plinths in relief, one for each step of the road. Done steps are green, the porcelain figure stands on the orange one where we are now, and the steps ahead are violet." />
      <div className="road">
        {steps.map((s) => (
          <div key={s.title} className={'step ' + s.state}>
            <h3>{s.title}</h3>
            <ul>{s.items.map(([t, d]) => <li key={t} className={d ? 'done' : ''}>{t}</li>)}</ul>
          </div>
        ))}
      </div>
      </div></div>
      <section className="sec">
        <h2>Past the edge of the map</h2>
        <div className="ideas">
          <div className="idea"><Vignette kind="layers" label="The porcelain figure climbing a stair of slabs, each with one gold stud" /><div><h3>A layer per transaction</h3><p>The engine already speaks whole numbers. The next question is how much of one forward pass an onchain program can do, and how to chain the rest.</p></div></div>
          <div className="idea"><Vignette kind="shelf" label="The figure lifting one more model onto an open shelf full of them" /><div><h3>A shelf nobody can close</h3><p>Open models, their licences and their fingerprints in one public index, with no owner who could take a page down.</p></div></div>
          <div className="idea"><Vignette kind="purse" label="A model on a plinth beside stacks of gold coins, the figure adding one" /><div><h3>Models that pay their own rent</h3><p>Each kept model with a small purse that tops up the next sealing, so the library grows without asking anyone.</p></div></div>
        </div>
      </section>
      <Link href="/library" className="card">
        <span><b>Open the library</b><span>The model kept today and the one after it</span></span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16M14 6l6 6-6 6" /></svg>
      </Link>
    </div>
  );
}
