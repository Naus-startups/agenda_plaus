import { createHash, createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import type { EmailVerificationStatusDTO, Role } from "@slotix/types";
import { env } from "../../config/env";
import { AppError, AuthenticationError, AuthorizationError, ConflictError, EmailNotVerifiedError, ValidationError } from "../../shared/errors";
import { domainEvents } from "../../shared/events/domainEvents";
import { sendEmail } from "../../shared/mailer";
import { logSecurityEvent } from "../../shared/securityLog";
import { forgetSessionUser } from "../../shared/sessionUsers";
import { normalizeEmail } from "../../shared/utils/email";
import { signTemporaryToken, verifyTemporaryToken } from "../../shared/utils/jwt";
import { verifyPassword } from "../../shared/utils/password";
import { authRepository } from "./auth.repository";
import { verificationEmail, type VerificationEmailKind } from "./verification.email";
import { verificationRepository } from "./verification.repository";

const CODE_VALID_MINUTES = 10;
const MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_MS = 60_000;
// Every email counts, the one of the sign-up included. With MAX_ATTEMPTS, this is what bounds
// how many guesses anyone gets at a code: 50 a day, out of a million.
const MAX_SENDS_PER_HOUR = 6;
const MAX_SENDS_PER_DAY = 10;

/*
 * What an unverified account holds instead of a session: a signed token that only says whose
 * verification is pending. It lets a client ask for the real state, another email, or (with
 * the password) a corrected address — nothing else accepts it. It proves nothing about the
 * address: that answer always comes from the database.
 */
const PENDING_AUDIENCE = "email-verification-pending";

export function signPendingToken(userId: string): string {
  return signTemporaryToken({ sub: userId }, PENDING_AUDIENCE, "30d");
}

// Null for anything that isn't one of these tokens. Also the key of the request limits.
export function readPendingToken(token: unknown): string | null {
  if (typeof token !== "string") return null;
  try {
    return verifyTemporaryToken<{ sub: string }>(token, PENDING_AUDIENCE).sub;
  } catch {
    return null;
  }
}

export function emailNotVerified(userId: string): EmailNotVerifiedError {
  return new EmailNotVerifiedError({ verificationToken: signPendingToken(userId) });
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// Six digits are few enough to try them all against a plain hash, so the stored one is keyed
// with a secret the database doesn't have. The row's id makes equal codes hash differently.
function hashCode(tokenId: string, code: string): string {
  return createHmac("sha256", env.JWT_ACCESS_SECRET).update(`agenda-plus/email-code/v1\n${tokenId}\n${code}`).digest("hex");
}

function codeMatches(token: { id: string; tokenHash: string }, code: string): boolean {
  const expected = Buffer.from(token.tokenHash, "hex");
  const given = Buffer.from(hashCode(token.id, code), "hex");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// Where the code is typed, for whoever doesn't have that page open (an employee, an older app).
// The address goes after the #, which browsers never send to a server. "equipa" tells the page
// it is an employee who only confirms the address and isn't offered the login; a cashier is.
function verificationPage(email: string, withoutLogin: boolean): string {
  const base = (env.APP_URL ?? env.WEB_URL ?? "http://localhost:3001").replace(/\/$/, "");
  return `${base}/verificar-email#email=${encodeURIComponent(email)}${withoutLogin ? "&equipa=1" : ""}`;
}

type Confirmed = { emailVerified: true; role: Role; loginEnabled: boolean };

function confirmed(result: { userId: string; role: Role; loginEnabled: boolean }): Confirmed {
  forgetSessionUser(result.userId);
  logSecurityEvent("email_verified", { userId: result.userId });
  domainEvents.emitEvent("EmailVerified", { userId: result.userId, role: result.role });
  return { emailVerified: true, role: result.role, loginEnabled: result.loginEnabled };
}

async function pendingUser(token: string) {
  const userId = readPendingToken(token);
  const user = userId ? await authRepository.findUserById(userId) : null;
  if (!user) throw new AuthenticationError("Este pedido de verificação expirou. Entra na tua conta para continuares.", "VERIFICATION_SESSION_INVALID");
  return user;
}

const kindFor = (user: { role: Role }): VerificationEmailKind => (user.role === "EMPLOYEE" ? "employee" : "register");

type SendResult = "sent" | "failed" | "cooldown" | "limited" | "verified" | "not-found";

export const verificationService = {
  // Issues a new code (ending the previous one) and emails it to the account's address.
  async send(userId: string, kind: VerificationEmailKind, options: { businessName?: string; ignoreCooldown?: boolean } = {}): Promise<SendResult> {
    const id = randomUUID();
    const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
    const now = new Date();
    const issued = await verificationRepository.issueToken(userId, {
      id,
      tokenHash: hashCode(id, code),
      expiresAt: new Date(now.getTime() + CODE_VALID_MINUTES * 60_000),
      now,
      cooldownMs: options.ignoreCooldown ? 0 : RESEND_COOLDOWN_MS,
      maxPerHour: MAX_SENDS_PER_HOUR,
      maxPerDay: MAX_SENDS_PER_DAY,
    });
    if (issued.status !== "issued") return issued.status;

    const message = verificationEmail({ kind, name: issued.name, code, pageUrl: verificationPage(issued.email, kind === "employee" && !issued.loginEnabled), validMinutes: CODE_VALID_MINUTES, loginEnabled: issued.loginEnabled, businessName: options.businessName });
    const sent = await sendEmail({ to: issued.email, ...message, idempotencyKey: `email-verification/${id}` });
    if (sent) return "sent";

    // Nobody received this code; without it the person can ask again right away.
    await verificationRepository.deleteToken(id);
    return "failed";
  },

  /*
   * An unknown address, an account with nothing to confirm and a wrong code get the same
   * answer. "Used" and "expired" are only said to whoever typed the right code, and running
   * out of attempts only to whoever also holds the account's pending token.
   */
  async confirmCode(input: { email: string; code: string; verificationToken?: string }): Promise<Confirmed> {
    const invalid = new ValidationError("Código incorreto ou já sem validade. Confirma os números ou pede um novo código.", "VERIFICATION_CODE_INVALID");
    const user = await authRepository.findUserByEmail(input.email);
    if (!user) throw invalid;

    const result = await verificationRepository.consumeCode(user.id, {
      matches: (token) => codeMatches(token, input.code),
      maxAttempts: MAX_ATTEMPTS,
      now: new Date(),
    });
    switch (result.status) {
      case "invalid":
        throw invalid;
      case "exhausted":
        if (readPendingToken(input.verificationToken) !== user.id) throw invalid;
        throw new AppError("VERIFICATION_ATTEMPTS_EXCEEDED", "Demasiadas tentativas erradas. Pede um novo código.", 429);
      case "used":
        throw new ValidationError("Este código já foi utilizado. Entra na tua conta.", "VERIFICATION_CODE_USED");
      case "expired":
        throw new ValidationError("Este código expirou. Pede um novo código.", "VERIFICATION_CODE_EXPIRED");
      case "verified":
        return confirmed(result);
    }
  },

  async confirmLink(token: string): Promise<Confirmed> {
    const result = await verificationRepository.consumeToken(hashToken(token), new Date());
    switch (result.status) {
      case "invalid":
        throw new ValidationError("Este link de verificação não é válido ou foi substituído por um mais recente.", "VERIFICATION_TOKEN_INVALID");
      case "used":
        throw new ValidationError("Este link de verificação já foi utilizado.", "VERIFICATION_TOKEN_USED");
      case "expired":
        throw new ValidationError("Este link de verificação expirou. Pede um novo e-mail.", "VERIFICATION_TOKEN_EXPIRED");
      case "verified":
        return confirmed(result);
    }
  },

  async status(verificationToken: string): Promise<EmailVerificationStatusDTO> {
    const user = await pendingUser(verificationToken);
    if (user.emailVerified) return { emailVerified: true, email: null, canChangeEmail: false, codeExpiresIn: null, resendAvailableIn: 0 };

    // Seconds left rather than dates: the clock of the phone or computer may be wrong.
    const live = await verificationRepository.findLiveToken(user.id);
    const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000));
    const codeExpiresIn = live && live.attempts < MAX_ATTEMPTS ? secondsUntil(live.expiresAt.getTime()) : 0;
    return {
      emailVerified: false,
      email: user.email,
      canChangeEmail: user.role !== "EMPLOYEE",
      // Longer than a code lasts = a link sent before codes existed: there is no code to type.
      codeExpiresIn: codeExpiresIn > 0 && codeExpiresIn <= CODE_VALID_MINUTES * 60 ? codeExpiresIn : null,
      resendAvailableIn: live ? secondsUntil(live.createdAt.getTime() + RESEND_COOLDOWN_MS) : 0,
    };
  },

  // For whoever proved the password: says what really happened.
  async resend(verificationToken: string): Promise<{ emailVerified: boolean; sent: boolean }> {
    const user = await pendingUser(verificationToken);
    const result = await verificationService.send(user.id, kindFor(user));
    if (result === "cooldown") throw new AppError("VERIFICATION_RECENTLY_SENT", "Acabámos de te enviar um e-mail. Espera um minuto antes de pedires outro.", 429);
    if (result === "limited") throw new AppError("VERIFICATION_SEND_LIMIT", "Já pediste demasiados códigos. Tenta novamente mais tarde.", 429);
    if (result === "failed") throw new AppError("EMAIL_SEND_FAILED", "Não foi possível enviar o e-mail agora. Tenta novamente daqui a pouco.", 502);
    return { emailVerified: result === "verified", sent: result === "sent" };
  },

  // For anyone typing an address: the answer is the same, and given before any of this work
  // is done, whether or not the address has an account.
  resendByEmail(email: string): void {
    void (async () => {
      const user = await authRepository.findUserByEmail(email);
      if (user && !user.emailVerified) await verificationService.send(user.id, kindFor(user));
    })().catch((error) => console.error("[email] reenvio da verificação falhou.", error));
  },

  // A mistyped address at sign-up. Asks for the password again, and only while unconfirmed.
  // Not for employees: whoever created the account knows its first password, and could
  // otherwise point it at an address of their own.
  async changeEmail(input: { verificationToken: string; password: string; email: string }): Promise<{ email: string; emailSent: boolean }> {
    const user = await pendingUser(input.verificationToken);
    if (user.emailVerified) throw new ConflictError("O teu e-mail já está verificado. Entra na tua conta.", "EMAIL_ALREADY_VERIFIED");
    if (user.role === "EMPLOYEE") throw new AuthorizationError("Pede ao responsável do espaço para corrigir o teu e-mail.", "EMPLOYEE_EMAIL_CHANGE_FORBIDDEN");
    if (!(await verifyPassword(input.password, user.passwordHash))) throw new ValidationError("Palavra-passe incorreta.", "CURRENT_PASSWORD_INCORRECT");

    const email = normalizeEmail(input.email);
    if (email === normalizeEmail(user.email)) throw new ValidationError("Esse já é o e-mail da tua conta.", "EMAIL_UNCHANGED");
    if (await authRepository.isEmailTaken(email)) throw new ConflictError("Este email já está registado.", "EMAIL_ALREADY_REGISTERED");

    if (!(await verificationRepository.changeUnverifiedEmail(user.id, email))) {
      throw new ConflictError("O teu e-mail já está verificado. Entra na tua conta.", "EMAIL_ALREADY_VERIFIED");
    }
    logSecurityEvent("unverified_email_changed", { userId: user.id });

    const result = await verificationService.send(user.id, "email-changed", { ignoreCooldown: true });
    return { email, emailSent: result === "sent" };
  },
};
