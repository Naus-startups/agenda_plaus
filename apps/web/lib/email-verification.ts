import { cookies } from "next/headers";

import { SESSION_COOKIE_OPTIONS } from "./session";

/*
 * Whose email verification this browser is waiting for: the signed token apps/api hands out
 * instead of a session (after a sign-up, or a correct password on an unverified account). It
 * is only a pointer: whether the address is verified is asked to the API every time, never
 * read from here. httpOnly, so the page can't see or change it.
 */
const PENDING_COOKIE = "slotix_email_verification";

// As long as the token itself (apps/api: verification.service.ts, signPendingToken).
const PENDING_MAX_AGE = 60 * 60 * 24 * 30;

export async function readPendingVerification(): Promise<string | null> {
  return (await cookies()).get(PENDING_COOKIE)?.value ?? null;
}

export async function writePendingVerification(token: unknown): Promise<void> {
  if (typeof token !== "string" || !token) return;
  (await cookies()).set(PENDING_COOKIE, token, { ...SESSION_COOKIE_OPTIONS, maxAge: PENDING_MAX_AGE });
}

export async function clearPendingVerification(): Promise<void> {
  (await cookies()).delete(PENDING_COOKIE);
}
