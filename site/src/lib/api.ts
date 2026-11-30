import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { findReleased } from '@/content/stories';
import { findPreview } from './access';
import { GUEST_COOKIE, isUuid } from './guest';

export type SlugContext = { params: Promise<{ slug: string }> };
export type IdContext = { params: Promise<{ id: string }> };

export const error = (status: number, message: string) => NextResponse.json({ error: message }, { status });

export async function currentUserId() {
  const session = await auth();
  return session?.user?.id;
}

// The signed-in account, if any, and the device's guest id set by the proxy.
export async function currentViewer() {
  const [userId, store] = await Promise.all([currentUserId(), cookies()]);
  const guestId = store.get(GUEST_COOKIE)?.value;
  return { userId, guestId: isUuid(guestId) ? guestId : undefined };
}

export async function storyFrom(ctx: SlugContext) {
  const { slug } = await ctx.params;
  return findReleased(slug) ?? (await findPreview(slug));
}
