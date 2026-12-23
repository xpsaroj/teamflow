import { NextResponse, type NextRequest } from 'next/server';
import {
  accountPath,
  withDestination,
  workspacePathHeader,
} from './features/auth/destinations';

import {
  accessCookieNames,
  renewalCookieNames,
} from './features/auth/endpoints';

const sessionCookies = [...accessCookieNames, ...renewalCookieNames];

export function proxy(request: NextRequest) {
  // Redirect signed-out visitors before the workspace can stream its skeleton.
  // The API validates sessions and permissions when each page loads its data.
  if (sessionCookies.some((name) => request.cookies.has(name))) {
    const headers = new Headers(request.headers);
    headers.set(workspacePathHeader, accountPath(request.nextUrl.pathname));
    return NextResponse.next({ request: { headers } });
  }

  return NextResponse.redirect(
    new URL(
      withDestination('/login', accountPath(request.nextUrl.pathname)),
      request.url,
    ),
  );
}

export const config = {
  matcher: [
    '/dashboard',
    '/calendar',
    '/notifications',
    '/teams/:path*',
    '/profile',
    '/settings',
  ],
};
