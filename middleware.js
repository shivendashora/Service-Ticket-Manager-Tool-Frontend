/* global process */
import { rewrite } from '@vercel/functions/middleware';

// Vercel Routing Middleware: runs before every /api request on Vercel.
//
// The browser always calls /api/... on this site, and this forwards the request
// to the backend in the BACKEND_URL environment variable (FastAPI or Flask),
// e.g. /api/auth/me -> https://<backend>/auth/me. Because the browser only ever
// talks to this domain, the backend's httpOnly login cookie stays first-party.
//
// Set BACKEND_URL in Vercel -> Project Settings -> Environment Variables.
// Locally, vite.config.js reads the same BACKEND_URL from .env for its dev proxy.

export const config = {
  matcher: '/api/:path*',
};

export default function middleware(request) {
  const backendUrl = process.env.BACKEND_URL;

  if (!backendUrl) {
    return Response.json(
      { detail: 'BACKEND_URL is not set in the Vercel environment variables' },
      { status: 500 }
    );
  }

  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '') || '/';

  // rewrite() proxies the request (method, headers, cookies, body) without a redirect
  return rewrite(new URL(`${backendUrl.replace(/\/$/, '')}${path}${url.search}`));
}
