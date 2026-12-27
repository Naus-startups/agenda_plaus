import { z } from "zod";

import { loginSchema as credentialsSchema, newPassword, registerSchema as accountSchema } from "@slotix/validation";
import { TURNSTILE_TOKEN_MAX } from "../../shared/turnstile";
import { phone } from "../../shared/validation/fields";

export { refreshSchema } from "@slotix/validation";

// From the Cloudflare Turnstile widget. Optional here: whether a request needs one depends on
// where it comes from (see auth.routes.ts).
const turnstileToken = z.string().max(TURNSTILE_TOKEN_MAX).optional();

export const loginSchema = credentialsSchema.extend({ turnstileToken });

// The dashboard's sign-up also sends the space, created once the email is confirmed.
export const registerSchema = accountSchema.extend({
  company: z.string().trim().min(2).max(120).optional(),
  category: z.string().max(60).optional(),
  turnstileToken,
});
export type RegisterBody = z.infer<typeof registerSchema>;

const verificationToken = z.string().min(1).max(2000);
const emailAddress = z.string().trim().toLowerCase().email().max(254);

// The 6-digit code from the email. `verificationToken` is optional: whoever holds it proved the
// password, and is told more about what went wrong. `token` is for links sent before codes existed.
export const confirmEmailSchema = z.union([
  z.object({ email: emailAddress, code: z.string().trim().regex(/^\d{6}$/), verificationToken: verificationToken.optional() }),
  z.object({ token: z.string().min(1).max(200) }),
]);
export const pendingVerificationSchema = z.object({ verificationToken });
export const resendVerificationSchema = z.union([z.object({ verificationToken }), z.object({ email: emailAddress, turnstileToken })]);
export const changeUnverifiedEmailSchema = z.object({ verificationToken, password: z.string().min(1).max(128), email: emailAddress });

export type ConfirmEmailInput = z.infer<typeof confirmEmailSchema>;
export type PendingVerificationInput = z.infer<typeof pendingVerificationSchema>;
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;
export type ChangeUnverifiedEmailInput = z.infer<typeof changeUnverifiedEmailSchema>;

export const forgotPasswordSchema = z.object({ email: emailAddress });
export const checkResetLinkSchema = z.object({ token: z.string().min(1).max(200) });
export const resetPasswordSchema = z.object({ token: z.string().min(1).max(200), newPassword });

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type CheckResetLinkInput = z.infer<typeof checkResetLinkSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

// Where Google sends the browser back to: the dashboard's own callback route.
const redirectUri = z.string().url();

export const googleUrlQuerySchema = z.object({
  redirectUri,
  // Opaque value the dashboard generates and checks again on the way back (CSRF).
  state: z.string().min(16).max(200),
});

export const googleAuthSchema = z.object({
  code: z.string().min(1).max(2000),
  redirectUri,
  // "login" only signs in an account that already exists; "register" creates the owner
  // account and its business in one go, so it needs the business name and category.
  mode: z.enum(["login", "register"]),
  company: z.string().trim().min(2).max(120).optional(),
  category: z.string().max(60).optional(),
  // Google doesn't share a phone number: the sign-up form asks for it.
  phone: phone.optional(),
});

export type GoogleUrlQuery = z.infer<typeof googleUrlQuerySchema>;
export type GoogleAuthInput = z.infer<typeof googleAuthSchema>;

const mode = z.enum(["login", "register"]);

// The app's flow. `returnUrl` is the deep link that brings the browser back to the app.
export const googleMobileStartSchema = z.object({
  mode,
  returnUrl: z.string().min(1).max(500),
});

export const googleMobileExchangeSchema = z.object({
  handoff: z.string().min(1).max(4000),
  verifier: z.string().min(1).max(200),
});

export const appleAuthSchema = z.object({
  // The JWT the phone receives from Apple after Face ID / password.
  identityToken: z.string().min(1).max(8000),
  mode,
  // Apple only tells the app the person's name the first time, so the app passes it on.
  name: z.string().trim().max(120).optional(),
});

export type GoogleMobileStartInput = z.infer<typeof googleMobileStartSchema>;
export type GoogleMobileExchangeInput = z.infer<typeof googleMobileExchangeSchema>;
export type AppleAuthInput = z.infer<typeof appleAuthSchema>;

// Optional: clients whose session predates sids hand back their refresh token so that
// logout can still end exactly that session.
export const logoutSchema = z.object({ refreshToken: z.string().min(1).max(4000).optional() }).default({});
