import type { Metadata } from 'next';
import Library from './Library';
export const metadata: Metadata = { title: 'The library', description: 'Every piece of Farwel 415, its hash, and where it lives onchain.' };
export default function Page() { return <Library />; }
