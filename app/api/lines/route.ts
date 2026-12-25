import { NextResponse } from 'next/server';
import { rpc } from '@/lib/chain';
import { LINES, readLineMemo, type Line } from '@/lib/format';

export const dynamic = 'force-dynamic';

export type Kept = { line: Line; o: string; sig: string; at: number | null };

// A kept line is public text. The model only ever saw children's stories, so words far from that stay off the page.
const OFF = /\b(n[i1]gg|f[a4]gg?ot|k[i1]ke|r[a4]pe|c[u\*]nt|porn|nazi|hitler|kill yourself|kys)\w*/i;

let held: { at: number; list: Kept[] } | null = null;

export async function GET() {
  if (held && Date.now() - held.at < 15000) return NextResponse.json({ lines: held.list });
  try {
    const raw = await rpc<any[]>('getSignaturesForAddress', [LINES, { limit: 400 }]);
    const seen = new Set<string>();
    const list: Kept[] = [];
    for (const x of raw ?? []) {
      if (x.err || typeof x.memo !== 'string') continue;
      const r = readLineMemo(x.memo);
      // a line cannot be seeded by a block newer than the one that carries it
      if (!r || r.line.slot > x.slot || OFF.test(r.line.q)) continue;
      const k = r.o + ':' + r.line.slot;
      if (seen.has(k)) continue;
      seen.add(k);
      list.push({ ...r, sig: x.signature, at: x.blockTime ?? null });
      if (list.length >= 40) break;
    }
    held = { at: Date.now(), list };
    return NextResponse.json({ lines: list });
  } catch (e) {
    if (held) return NextResponse.json({ lines: held.list });
    return NextResponse.json({ lines: [], error: (e as Error).message }, { status: 502 });
  }
}
