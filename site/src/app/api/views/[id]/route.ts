import { NextResponse } from 'next/server';
import { currentViewer, error, type IdContext } from '@/lib/api';
import { isUuid } from '@/lib/guest';
import { recordWatchTime } from '@/lib/social';

export async function POST(req: Request, ctx: IdContext) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return error(404, 'Watch not found');
  const { guestId } = await currentViewer();
  if (!guestId) return error(400, 'Missing guest id');
  const { seconds } = (await req.json().catch(() => ({}))) as { seconds?: unknown };
  const n = Math.floor(Number(seconds));
  if (!Number.isFinite(n) || n < 0) return error(400, 'Bad watch time');
  if (!(await recordWatchTime(id, guestId, n))) return error(404, 'Watch not found');
  return NextResponse.json({ ok: true });
}
