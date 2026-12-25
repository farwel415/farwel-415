import { NextResponse } from 'next/server';
import { rpc, blockAt } from '@/lib/chain';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const slot = await rpc<number>('getSlot', [{ commitment: 'finalized' }]);
    const b = await blockAt(slot);
    if (!b) throw new Error('no block');
    return NextResponse.json(b, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
