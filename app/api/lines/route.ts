import { NextResponse } from 'next/server';
import { recordsAt } from '@/lib/chain';
import { LINES, keptFrom, type KeptRecord } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export type Kept = KeptRecord;

let held: { at: number; list: Kept[] } | null = null;

export async function GET() {
  if (held && Date.now() - held.at < 15000) return NextResponse.json({ lines: held.list });
  try {
    const list = keptFrom(await recordsAt(LINES, 400));
    held = { at: Date.now(), list };
    return NextResponse.json({ lines: list });
  } catch (e) {
    if (held) return NextResponse.json({ lines: held.list });
    return NextResponse.json({ lines: [], error: (e as Error).message }, { status: 502 });
  }
}
