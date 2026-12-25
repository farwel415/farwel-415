import { NextRequest, NextResponse } from 'next/server';
import { memoKept } from '@/lib/chain';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// POST-free and stateless: the caller names the signatures, we return their memos.
// A transaction never changes once confirmed, so a complete answer is cached for good.
export async function GET(req: NextRequest) {
  const list = (req.nextUrl.searchParams.get('s') ?? '').split(',').filter((x) => /^[1-9A-HJ-NP-Za-km-z]{60,90}$/.test(x)).slice(0, 12);
  if (!list.length) return NextResponse.json({ error: 'no signatures' }, { status: 400 });
  const out: (string | null)[] = new Array(list.length).fill(null);
  let ok = true, i = 0;
  const t0 = Date.now();
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (;;) {
      const k = i++;
      if (k >= list.length) return;
      // out of time: answer with what was read; each memo already read is kept, so the next call goes further
      if (Date.now() - t0 > 20000) { ok = false; continue; }
      try { out[k] = await memoKept(list[k]); } catch { ok = false; }
    }
  }));
  return NextResponse.json({ memos: out, ok }, {
    headers: { 'cache-control': ok ? 'public, s-maxage=31536000, max-age=86400, immutable' : 'no-store' },
  });
}
