import Link from 'next/link';
import Well from '@/components/Well';
import Try from '@/components/Try';
import KeyMark from '@/components/KeyMark';
import Ca from '@/components/Ca';
import manifest from '@/lib/manifest.json';
import { fmt } from '@/lib/site';

const Arrow = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16M14 6l6 6-6 6" /></svg>;

export default function Home() {
  const kb = Math.round(manifest.b / 1024);
  return (
    <>
      <section className="hero">
        <Well height={430} />
        <h1>No goodbye for open weights</h1>
        <p className="sub">Farwel 415 is a small open model sealed into the ledger in 415 parts. It already runs, and anything it writes can be replayed.</p>
        <Ca />
        <p className="when">Written in December 2026</p>
      </section>

      <article className="letter">
        <p>A thing you were given should not be able to leave. Open models leave all the time: a page changes, a file is swapped, a licence is rewritten, and what was open on Monday is a memory by Friday.</p>
        <p>Farwel is a place where that cannot happen. The first mind kept here is tiny. Give it the start of a sentence and it tells a small story. The whole of it is {kb} KB, cut into {fmt(manifest.p)} pieces, and it runs right here, on your device.</p>
        <Try />
        <p className="fine" style={{ marginTop: '-.6em', marginBottom: '1.6em' }}>Change the words and press Enter. Nothing is sent to a server: the answer is computed in this tab.</p>

        <h2><KeyMark size={24} />Why weights go missing</h2>
        <p>A model is a long list of numbers, its weights. Whoever holds the list holds the model. When the makers publish the list, anyone can run it, study it and keep it. That is what open weights means, and it is the most generous habit this field has.</p>
        <p>But published is not the same as kept. Most of us fetch weights from a web page that somebody else controls. The page can ask who you are, change its terms, replace the file, or close. After that you are trusting that a stranger saved a copy, and that the copy is the true one.</p>

        <h2><KeyMark size={24} />Written where nothing is erased</h2>
        <p>The ledger is a record that thousands of machines hold and nobody can rewrite. We write the model into it. First a manifest with a 32-byte fingerprint of the whole file. Then a spine: one hash for every piece, in order. Then the {fmt(manifest.p)} pieces themselves, {manifest.z} bytes each.</p>
        <p>There is no contract in the middle and no admin key that can edit, pause or delete. A reader takes the pieces off the chain, checks each one against the spine, and refuses anything that does not match. If you hold a copy from anywhere at all, one hash tells you whether it is the same model.</p>
        <p>Because the ledger does the keeping, the cost is small. Sealing Farwel 415 takes {manifest.memos} transactions and about 0.0022 SOL in fees. A model sixty times larger costs about a tenth of a SOL.</p>

        <h2><KeyMark size={24} />Awake from the first day</h2>
        <p>Run one model on two machines and the answers can drift apart, since each chip rounds fractions its own way. Farwel has no fractions. Every step is done on whole numbers, and even the curves it needs are tables stored inside the file. Same pieces, same words in, same words out, on a phone or a server.</p>
        <p>Each line also needs a little chance, so we borrow it from the chain: the seed is the hash of a finalized block. That makes every line a thing you can replay. Open its link, let your browser run the model again, and watch each token land in the same place.</p>

        <h2><KeyMark size={24} />Room to grow</h2>
        <p>Farwel 415 will be outgrown, and that is the plan. Larger open models go onto the same shelf with the same tool, and the small ones stay where they are. Fees from the token pay for the sealing, and the wallets that hold it <Link href="/vote">vote on which model comes next</Link>. The shelf only gets longer.</p>
        <p>Further out, the hard part: running more of the thinking on the chain itself, a layer at a time. A model of real size cannot do that today and we will not pretend otherwise. Whole numbers are how we get ready for it.</p>
        <p>The training is not ours. Farwel began as stories260K, which Andrej Karpathy made and gave away under the MIT licence. We turned it into whole numbers and gave it somewhere to stay.</p>
        <p className="sign">F.</p>

        <Link href="/library" className="card">
          <span><b>Open the library</b><span>The model, its fingerprint and the records that hold it</span></span>
          <Arrow />
        </Link>
      </article>
    </>
  );
}
