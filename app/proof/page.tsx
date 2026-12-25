import type { Metadata } from 'next';
import { Suspense } from 'react';
import Proof from './Proof';
export const metadata: Metadata = { title: 'Replay any line', description: 'Rerun any line Farwel wrote in your own browser and compare every token.' };
export default function Page() { return <Suspense><Proof /></Suspense>; }
