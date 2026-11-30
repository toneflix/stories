import { NextResponse } from 'next/server';
import { currentViewer, error, storyFrom, type SlugContext } from '@/lib/api';
import { startView } from '@/lib/social';

export async function POST(req: Request, ctx: SlugContext) {
  const story = await storyFrom(ctx);
  if (!story) return error(404, 'Story not found');
  const { guestId, userId } = await currentViewer();
  if (!guestId) return error(400, 'Missing guest id');
  const { seconds } = (await req.json().catch(() => ({}))) as { seconds?: unknown };
  const id = await startView(story.slug, { guestId, userId }, Math.max(0, Math.floor(Number(seconds) || 0)));
  return NextResponse.json({ id });
}
