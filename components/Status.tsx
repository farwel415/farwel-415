'use client';
import { useFarwel } from '@/lib/store';
import { fmt } from '@/lib/site';
import manifest from '@/lib/manifest.json';

export default function Status() {
  const s = useFarwel();
  let text = 'Fetching the model…', on = false;
  if (s.chain === 'sealed') { text = `All ${fmt(manifest.p)} pieces read from the chain and checked, slot ${fmt(s.lastSlot)}`; on = true; }
  else if (s.chain === 'reading' && s.mirror === 'ok' && s.local >= manifest.p) { text = `${fmt(manifest.p)} pieces match the fingerprint. ${fmt(Math.min(s.sealedMemos, manifest.memos))} of ${fmt(manifest.memos)} records are onchain${s.sealedMemos >= manifest.memos ? "" : " so far"}`; on = true; }
  else if (s.mirror === 'ok') { text = s.local < manifest.p ? `Checking pieces against the fingerprint: ${fmt(s.local)} of ${fmt(manifest.p)}` : s.chain === 'unsealed' ? `${fmt(manifest.p)} pieces match the fingerprint. Sealing onchain opens at launch` : `All ${fmt(manifest.p)} pieces match the fingerprint`; on = s.local === manifest.p; }
  else if (s.mirror === 'bad') text = 'This copy does not match the fingerprint. It was refused.';
  else if (s.mirror === 'error') text = 'Could not fetch the model. Reload to try again.';
  return <div className="status" role="status"><i className={on ? 'on' : ''} />{text}</div>;
}
