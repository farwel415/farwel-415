import { NextResponse } from 'next/server';
import { CLUSTER, LIBRARY, signatures } from '@/lib/chain';
import manifest from '@/lib/manifest.json';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const sigs = await signatures();
    const full = sigs.length >= manifest.memos;
    return NextResponse.json({ cluster: CLUSTER, address: LIBRARY, sigs }, {
      headers: { 'cache-control': `public, s-maxage=${full ? 600 : 20}, stale-while-revalidate=60` },
    });
  } catch (e) {
    return NextResponse.json({ cluster: CLUSTER, address: LIBRARY, sigs: [], error: (e as Error).message }, { status: 200, headers: { 'cache-control': 'no-store' } });
  }
}
