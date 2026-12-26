import { createHash } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { AppError } from "../errors";
import { logSecurityEvent } from "../securityLog";
import { normalizeEmail } from "../utils/email";
import { publicNetwork } from "../utils/ip";

/*
 * Fixed-window request limits, kept in memory. Enough while the API runs as one process
 * (as the realtime hub already assumes); several instances would each count separately,
 * which only makes the limits looser, never blocks anyone wrongly.
 *
 * Keys lean on the account (email, user id) rather than the IP: the web dashboard calls
 * the API from its own server, so all of its users can share one IP unless TRUST_PROXY is
 * set behind a proxy that forwards the real client address.
 */
interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

const sweep = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
}, 60_000);
sweep.unref();

function openBucket(key: string, windowMs: number): Bucket {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  return bucket;
}

interface RateLimitRule {
  windowMs: number;
  max: number;
  // What is being counted; returning null skips this rule for the request.
  key: (req: Request) => string | null | undefined;
}

export function rateLimit(name: string, ...rules: RateLimitRule[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();

    for (const [index, rule] of rules.entries()) {
      const subject = rule.key(req);
      if (!subject) continue;

      const bucket = openBucket(`${name}:${index}:${subject}`, rule.windowMs);
      bucket.count += 1;

      if (bucket.count > rule.max) {
        res.setHeader("Retry-After", Math.ceil((bucket.resetAt - now) / 1000).toString());
        next(new AppError("RATE_LIMITED", "Demasiadas tentativas. Aguarde alguns minutos e tente novamente.", 429));
        return;
      }
    }
    next();
  };
}

// The end user's address (see shared/internalProxy.ts). A signed dashboard request that
// couldn't tell the user's IP isn't counted per IP at all — counting it against the
// dashboard server's address would make every dashboard user share one limit.
export const byIp = (req: Request) => (req.viaInternalProxy ? req.clientIp : (req.clientIp ?? req.ip ?? "unknown"));
// A refresh token is limited on its own: the dashboard refreshes all of its users' sessions
// from one server, so a per-IP limit would end unrelated users' sessions together.
export const byRefreshToken = (req: Request) => {
  const token = (req.body as { refreshToken?: unknown } | undefined)?.refreshToken;
  return typeof token === "string" ? createHash("sha256").update(token).digest("hex") : null;
};
export const byUser = (req: Request) => req.user?.id;
export const byBodyEmail = (req: Request) => {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  // The canonical address: "Ana@X.ao" and " ana@x.ao" are one bucket. Variants that are
  // different addresses (ana_silva vs ana.silva) are different accounts too, now that
  // lookups match exactly — so they can't be used to spread attempts against one account.
  return typeof email === "string" ? normalizeEmail(email) : null;
};

const HOUR = 60 * 60_000;
const SIGNUP_WINDOWS = [
  { name: "hour", windowMs: HOUR, max: 10 },
  { name: "day", windowMs: 24 * HOUR, max: 30 },
];
// New accounts in an hour, from anywhere, worth a look in the logs. Never refuses anyone.
export const SIGNUP_SPIKE = 100;

/*
 * How many accounts one connection may create, however it signs up (password, Google, Apple).
 * A whole neighbourhood can share a mobile operator's address, so it counts as little as
 * possible: accounts really created, not attempts (a taken email, a mistake or a failure give
 * the place back), and nothing when the address is unknown or is one of our own proxies.
 */
export async function withinSignupLimit<T>(ip: string | undefined, create: () => Promise<T>): Promise<T> {
  const network = publicNetwork(ip);
  const windows = network ? SIGNUP_WINDOWS.map((window) => ({ ...window, bucket: openBucket(`signup:${window.name}:${network}`, window.windowMs) })) : [];

  const full = windows.find(({ bucket, max }) => bucket.count >= max);
  if (full) {
    logSecurityEvent("signup_limit", { ip, count: full.max, reason: full.name });
    throw new AppError("RATE_LIMITED", "Já foram criadas demasiadas contas a partir desta ligação. Tenta novamente mais tarde.", 429);
  }

  // Taken before creating, so simultaneous requests can't all find the last place free.
  for (const { bucket } of windows) bucket.count += 1;
  let account: T;
  try {
    account = await create();
  } catch (error) {
    for (const { bucket } of windows) bucket.count -= 1;
    throw error;
  }

  const everyone = openBucket("signup:everyone", HOUR);
  everyone.count += 1;
  if (everyone.count === SIGNUP_SPIKE) logSecurityEvent("signup_spike", { count: everyone.count, reason: "contas novas numa hora" });
  return account;
}

// Wrong passwords before a login has to pass the Turnstile check as well.
const FAILED_LOGINS_ALLOWED = 3;
const loginFailureKeys = (req: Request) => {
  const network = publicNetwork(req.clientIp);
  return { account: `login-failed:account:${byBodyEmail(req)}`, network: network && `login-failed:ip:${network}` };
};

export function recordLoginFailure(req: Request): void {
  const { account, network } = loginFailureKeys(req);
  for (const key of [account, network]) if (key) openBucket(key, 15 * 60_000).count += 1;
}

// The right password ends the account's count; the address keeps its own.
export function clearLoginFailures(req: Request): void {
  buckets.delete(loginFailureKeys(req).account);
}

export function hasManyLoginFailures(req: Request): boolean {
  const { account, network } = loginFailureKeys(req);
  return [account, network].some((key) => {
    const bucket = key ? buckets.get(key) : undefined;
    return bucket !== undefined && bucket.resetAt > Date.now() && bucket.count >= FAILED_LOGINS_ALLOWED;
  });
}

// Tests start every case from empty counters.
export function resetRateLimits(): void {
  buckets.clear();
}
