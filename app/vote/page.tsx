import type { Metadata } from 'next';
import Vote from './Vote';
export const metadata: Metadata = { title: 'The next model', description: 'Holders choose which open model Farwel seals next. One ballot per wallet, weighed by what it holds, counted from the ledger.' };
export default function Page() { return <Vote />; }
