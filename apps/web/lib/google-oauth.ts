import type { NextRequest } from "next/server";

import { clientIpFrom, internalProxyHeaders } from "./internal-proxy";

// What the dashboard remembers between sending the browser to Google and getting it back:
// the anti-forgery state, and what the user was doing (signing in, or creating a space).
export const GOOGLE_OAUTH_COOKIE = "slotix_google_oauth";

export interface GoogleOAuthPending {
  state: string;
  mode: "login" | "register";
  company?: string;
  category?: string;
  phone?: string;
}

// Must be identical in both steps and match a redirect URI authorised in Google Cloud.
// NEXT_APP_URL pins it in production; locally it follows the address in use.
export function googleRedirectUri(request: NextRequest): string {
  const origin = (process.env.NEXT_APP_URL || request.nextUrl.origin).replace(/\/$/, "");
  return `${origin}/api/auth/google/callback`;
}

/*
 * Google only comes back to NEXT_APP_URL, and the cookie that proves this browser asked
 * belongs to the domain that set it. Someone starting on another of the site's domains is
 * therefore sent to that one first, keeping what they chose; null when already there. The
 * marker stops it from repeating if a proxy hides the domain in use.
 */
export function canonicalGoogleStart(requestUrl: string, host: string | null): URL | null {
  if (!process.env.NEXT_APP_URL) return null;
  const current = new URL(requestUrl);
  const target = new URL(process.env.NEXT_APP_URL);
  target.pathname = current.pathname;
  target.search = current.search;
  if (target.host === (host ?? current.host) || current.searchParams.has("canonical")) return null;
  target.searchParams.set("canonical", "1");
  return target;
}

// Called without the session's token on purpose: apiProxyFetch retries a 401 after
// refreshing a stale session, and Google's one-time code can't be sent twice.
export function googleApiFetch(request: NextRequest, path: string, init: RequestInit = {}): Promise<Response> {
  const apiUrl = process.env.NEXT_API_URL ?? "http://localhost:3000/api/v1";
  return fetch(`${apiUrl}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
      ...internalProxyHeaders(clientIpFrom(request.headers)),
    },
    cache: "no-store",
  });
}

// The login page only explains these; anything else there is shown as the generic failure.
const LOGIN_ERRORS = new Set(["google", "google_config", "google_cancelled", "google_not_registered", "email_not_verified"]);

// The page each flow started on, with the error code its own effect knows how to show.
export function googleErrorUrl(request: NextRequest, mode: "login" | "register", error: string): URL {
  if (mode === "register") return new URL(`/cadastro?error=${error}`, request.nextUrl.origin);
  return new URL(`/login?error=${LOGIN_ERRORS.has(error) ? error : "google"}`, request.nextUrl.origin);
}
