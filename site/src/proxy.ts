import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/auth';
import { isReleased } from '@/content/stories';
import { hasEarlyAccess } from '@/lib/access';
import { GUEST_COOKIE, guestCookie, isUuid } from '@/lib/guest';

// Videos and live player files of unreleased stories are only served to early-access accounts.
async function gate(req: NextRequest) {
  const id = req.nextUrl.pathname.split('/')[req.nextUrl.pathname.startsWith('/play/') ? 3 : 2];
  if (!id || isReleased(id)) return NextResponse.next();
  const session = await auth();
  if (await hasEarlyAccess(session?.user?.id)) return NextResponse.next();
  return new NextResponse(null, { status: 404 });
}

// Gives each device a guest id on its first visit, visible to this request's handler too.
function withGuest(req: NextRequest) {
  if (isUuid(req.cookies.get(GUEST_COOKIE)?.value)) return NextResponse.next();
  const id = crypto.randomUUID();
  req.cookies.set(GUEST_COOKIE, id);
  const res = NextResponse.next({ request: { headers: req.headers } });
  res.cookies.set(GUEST_COOKIE, id, guestCookie);
  return res;
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/media/') || pathname.startsWith('/play/stories/')) return gate(req);
  return withGuest(req);
}

export const config = {
  matcher: ['/media/:id/:path*', '/play/stories/:id/:path*', '/((?!_next/|api/auth/|.*\\.).*)'],
};
