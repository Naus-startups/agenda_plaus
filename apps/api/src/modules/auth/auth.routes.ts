import { byBodyEmail, byIp, byRefreshToken, hasManyLoginFailures, rateLimit } from "../../shared/middleware/rateLimit";
import { turnstile, turnstileExpected, turnstileToken } from "../../shared/turnstile";
import express, { Router, type Request } from "express";
import { authenticate } from "../../shared/middleware/authenticate";
import { validate, validateQuery } from "../../shared/middleware/validate";
import { authController } from "./auth.controller";
import { passwordResetController } from "./passwordReset.controller";
import { verificationController } from "./verification.controller";
import { readPendingToken } from "./verification.service";
import {
  appleAuthSchema,
  changeUnverifiedEmailSchema,
  checkResetLinkSchema,
  confirmEmailSchema,
  forgotPasswordSchema,
  googleAuthSchema,
  googleMobileExchangeSchema,
  googleMobileStartSchema,
  googleUrlQuerySchema,
  loginSchema,
  logoutSchema,
  pendingVerificationSchema,
  refreshSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
} from "./auth.schema";

export const authRoutes = Router();

const MINUTE = 60_000;
// Per account first (the dashboard's users can share one server IP), per IP as a backstop
// against one machine spraying many accounts. See shared/middleware/rateLimit.ts.
const loginLimit = rateLimit("login", { windowMs: 15 * MINUTE, max: 10, key: byBodyEmail }, { windowMs: 15 * MINUTE, max: 300, key: byIp });
const registerLimit = rateLimit("register", { windowMs: 60 * MINUTE, max: 5, key: byBodyEmail }, { windowMs: 60 * MINUTE, max: 100, key: byIp });
const refreshLimit = rateLimit("refresh", { windowMs: 15 * MINUTE, max: 30, key: byRefreshToken });
const oauthLimit = rateLimit("oauth", { windowMs: 15 * MINUTE, max: 100, key: byIp });

const byPendingAccount = (req: Request) => readPendingToken((req.body as { verificationToken?: unknown } | undefined)?.verificationToken);
// Phones on one mobile network can share an IP. On top of the five attempts per code kept in
// the database (see verification.service); by address, whether or not it has an account.
const confirmLimit = rateLimit("verify-email", { windowMs: 15 * MINUTE, max: 20, key: byBodyEmail }, { windowMs: 15 * MINUTE, max: 100, key: byIp });
const verificationStatusLimit = rateLimit("verification-status", { windowMs: 15 * MINUTE, max: 300, key: byPendingAccount }, { windowMs: 15 * MINUTE, max: 1000, key: byIp });
// On top of the per-minute, per-hour and per-day limits kept in the database (see verification.service).
const resendLimit = rateLimit(
  "resend-verification",
  { windowMs: 60 * MINUTE, max: 5, key: byBodyEmail },
  { windowMs: 60 * MINUTE, max: 5, key: byPendingAccount },
  { windowMs: 60 * MINUTE, max: 50, key: byIp },
);
const changeEmailLimit = rateLimit("change-unverified-email", { windowMs: 60 * MINUTE, max: 5, key: byPendingAccount }, { windowMs: 60 * MINUTE, max: 50, key: byIp });

// The answer says whether the address has an account: the limit per IP is what stops someone
// from checking a list of them.
const forgotPasswordLimit = rateLimit("forgot-password", { windowMs: 60 * MINUTE, max: 5, key: byBodyEmail }, { windowMs: 60 * MINUTE, max: 20, key: byIp });
const resetPasswordLimit = rateLimit("reset-forgotten-password", { windowMs: 15 * MINUTE, max: 100, key: byIp });

// Creating an account with a space is only done in the dashboard, so it always needs the check,
// even when someone calls the API directly.
const registerCheck = turnstile("register", {
  when: (req) => turnstileExpected(req) || (req.body as { company?: string }).company !== undefined || turnstileToken(req) !== undefined,
  ifUnavailable: "refuse",
});
// Only after several wrong passwords; if Cloudflare is down, loginLimit still protects it.
const loginCheck = turnstile("login", { when: (req) => turnstileExpected(req) && hasManyLoginFailures(req), ifUnavailable: "allow" });
// For an address anyone can type. Whoever holds the account's pending token proved its password.
const resendCheck = turnstile("resend-verification", { when: (req) => turnstileExpected(req) && "email" in (req.body as object), ifUnavailable: "refuse" });

authRoutes.post("/register", validate(registerSchema), registerLimit, registerCheck, authController.register);
authRoutes.post("/login", validate(loginSchema), loginLimit, loginCheck, authController.login);
// Confirming an email address. All POST: opening a link never changes anything by itself, and
// the codes and tokens stay out of the API's URLs and logs.
authRoutes.post("/email-verification/confirm", confirmLimit, validate(confirmEmailSchema), verificationController.confirm);
authRoutes.post("/email-verification/status", validate(pendingVerificationSchema), verificationStatusLimit, verificationController.status);
authRoutes.post("/email-verification/resend", validate(resendVerificationSchema), resendLimit, resendCheck, verificationController.resend);
authRoutes.post("/email-verification/change-email", validate(changeUnverifiedEmailSchema), changeEmailLimit, verificationController.changeEmail);
// A forgotten password: ask for the link, then choose a new one with it.
authRoutes.post("/password-reset/request", validate(forgotPasswordSchema), forgotPasswordLimit, passwordResetController.request);
authRoutes.post("/password-reset/check", resetPasswordLimit, validate(checkResetLinkSchema), passwordResetController.check);
authRoutes.post("/password-reset/confirm", resetPasswordLimit, validate(resetPasswordSchema), passwordResetController.confirm);
authRoutes.get("/google/url", oauthLimit, validateQuery(googleUrlQuerySchema), authController.googleUrl);
authRoutes.post("/google", oauthLimit, validate(googleAuthSchema), authController.google);
authRoutes.post("/google/mobile/start", oauthLimit, validate(googleMobileStartSchema), authController.googleMobileStart);
authRoutes.get("/google/mobile/callback", oauthLimit, authController.googleMobileCallback);
authRoutes.post("/google/mobile/exchange", oauthLimit, validate(googleMobileExchangeSchema), authController.googleMobileExchange);
authRoutes.post("/apple", oauthLimit, validate(appleAuthSchema), authController.apple);
authRoutes.post("/apple/mobile/start", oauthLimit, validate(googleMobileStartSchema), authController.appleMobileStart);
// Apple answers with an HTML form post, not JSON.
authRoutes.post("/apple/mobile/callback", oauthLimit, express.urlencoded({ extended: false }), authController.appleMobileCallback);
// Same handoff as Google's flow; the name only says which button started it.
authRoutes.post("/apple/mobile/exchange", oauthLimit, validate(googleMobileExchangeSchema), authController.googleMobileExchange);
authRoutes.post("/refresh", refreshLimit, validate(refreshSchema), authController.refresh);
authRoutes.post("/logout", authenticate, validate(logoutSchema), authController.logout);
authRoutes.post("/logout-all", authenticate, authController.logoutAll);
authRoutes.get("/me", authenticate, authController.me);
