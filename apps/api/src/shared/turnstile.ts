import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { AppError } from "./errors";
import { logSecurityEvent } from "./securityLog";

/*
 * Cloudflare Turnstile: the widget on the page hands out a token, and only Cloudflare's
 * Siteverify, asked from here with the secret key, says whether it is good. A token lasts five
 * minutes, works once, and belongs to the action (form) it was issued for.
 *
 * Without TURNSTILE_SECRET_KEY nothing is asked of anyone: that is the off switch.
 */
const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TIMEOUT_MS = 5000;
export const TURNSTILE_TOKEN_MAX = 2048;

// Also the widget's `action` (apps/web/components/auth/Turnstile.tsx); keep both in step. No
// page asks for "create-business" yet (see businesses.routes.ts).
export type TurnstileAction = "register" | "login" | "resend-verification" | "create-business";

type Outcome = { result: "passed" | "failed" | "unavailable"; reason?: string };

interface SiteverifyAnswer {
  success?: boolean;
  action?: string;
  "error-codes"?: string[];
  metadata?: { result_with_testing_key?: boolean };
}

// Our key or Cloudflare at fault, not the visitor.
const NOT_THE_VISITOR = new Set(["missing-input-secret", "invalid-input-secret", "internal-error", "bad-request"]);

async function askCloudflare(body: string): Promise<SiteverifyAnswer | null> {
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const answer = (await response.json()) as SiteverifyAnswer | null;
    return typeof answer?.success === "boolean" ? answer : null;
  } catch {
    return null;
  }
}

export async function verifyTurnstile(token: string, action: TurnstileAction, ip?: string): Promise<Outcome> {
  // The idempotency key lets the retry ask again about a token the first try may have used up.
  const body = JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token, idempotency_key: randomUUID(), ...(ip ? { remoteip: ip } : {}) });
  let answer = await askCloudflare(body);
  if (!answer || answer["error-codes"]?.includes("internal-error")) answer = await askCloudflare(body);
  if (!answer) return { result: "unavailable", reason: "no-answer" };

  const errors = answer["error-codes"] ?? [];
  if (!answer.success) {
    return { result: errors.some((code) => NOT_THE_VISITOR.has(code)) ? "unavailable" : "failed", reason: errors.join(",") || "refused" };
  }

  // Cloudflare's test keys accept anyone, and answer without an action.
  if (answer.metadata?.result_with_testing_key) {
    return env.NODE_ENV === "production" ? { result: "unavailable", reason: "testing-key-in-production" } : { result: "passed" };
  }
  if (answer.action !== action) return { result: "failed", reason: "wrong-action" };
  return { result: "passed" };
}

/*
 * Who can be asked for a token: the dashboard's visitors (requests signed by its server). The
 * app has no widget yet and calls the API directly, so it is only asked once a version that
 * sends tokens is out and TURNSTILE_ENFORCE_APP is on. Until then a script that calls the API
 * directly can pass for the app; the request and sign-up limits are what holds it.
 */
export const turnstileExpected = (req: Request): boolean => Boolean(req.viaInternalProxy) || env.TURNSTILE_ENFORCE_APP === "true";

export const turnstileToken = (req: Request): string | undefined => {
  const token = (req.body as { turnstileToken?: unknown } | undefined)?.turnstileToken;
  return typeof token === "string" && token ? token : undefined;
};

interface TurnstileRule {
  // Whether this request has to pass the check.
  when: (req: Request) => boolean;
  // When Cloudflare can't answer: "refuse" the request, or "allow" it where something else
  // (a password, its limits) still protects the route.
  ifUnavailable: "refuse" | "allow";
}

// After the route's own rate limit, so nobody can make this API call Cloudflare without end.
export function turnstile(action: TurnstileAction, rule: TurnstileRule) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!env.TURNSTILE_SECRET_KEY || !rule.when(req)) return next();

    const email = (req.body as { email?: unknown } | undefined)?.email;
    const details = { ip: req.clientIp, userId: req.user?.id, email: typeof email === "string" ? email : undefined, method: req.method, path: req.originalUrl.split("?")[0] };

    const token = turnstileToken(req);
    if (!token) {
      // A login learns this way that it now needs one; the other forms always send it.
      if (action !== "login") logSecurityEvent("turnstile_failed", { ...details, reason: "missing-token" });
      return next(new AppError("TURNSTILE_REQUIRED", "Confirma que não és um robô e tenta novamente.", 403));
    }

    const { result, reason }: Outcome = token.length > TURNSTILE_TOKEN_MAX ? { result: "failed", reason: "too-long" } : await verifyTurnstile(token, action, req.clientIp);
    if (result === "passed") return next();
    if (result === "failed") {
      logSecurityEvent("turnstile_failed", { ...details, reason });
      return next(new AppError("TURNSTILE_FAILED", "Não foi possível confirmar que não és um robô. Tenta novamente.", 403));
    }

    logSecurityEvent("turnstile_unavailable", { ...details, reason });
    if (rule.ifUnavailable === "allow") return next();
    return next(new AppError("TURNSTILE_UNAVAILABLE", "A verificação de segurança está indisponível de momento. Tenta novamente daqui a pouco.", 503));
  };
}
