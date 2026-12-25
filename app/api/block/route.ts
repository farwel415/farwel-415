import { NextRequest, NextResponse } from 'next/server';
import { rpc } from '@/lib/chain';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const slot = Number(req.nextUrl.searchParams.get('slot'));
  if (!Number.isInteger(slot) || slot < 0) return NextResponse.json({ error: 'bad slot' }, { status: 400 });
  try {
    const b = await rpc<any>('getBlock', [slot, { transactionDetails: 'none', rewards: false, maxSupportedTransactionVersion: 0, commitment: 'finalized' }]);
    if (!b?.blockhash) throw new Error('no block');
    return NextResponse.json({ slot, blockhash: b.blockhash, time: b.blockTime ?? null }, { headers: { 'cache-control': 'public, s-maxage=31536000, immutable' } });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502, headers: { 'cache-control': 'no-store' } });
  }
}
