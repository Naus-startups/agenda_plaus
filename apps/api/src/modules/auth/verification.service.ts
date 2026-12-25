import { createHash, randomBytes } from "node:crypto";
import type { EmailVerificationStatusDTO, Role } from "@slotix/types";
import { env } from "../../config/env";
import { AppError, AuthenticationError, AuthorizationError, ConflictError, EmailNotVerifiedError, ValidationError } from "../../shared/errors";
import { sendEmail } from "../../shared/mailer";
import { logSecurityEvent } from "../../shared/securityLog";
import { forgetSessionUser } from "../../shared/sessionUsers";
import { normalizeEmail } from "../../shared/utils/email";
import { signTemporaryToken, verifyTemporaryToken } from "../../shared/utils/jwt";
import { verifyPassword } from "../../shared/utils/password";
import { authRepository } from "./auth.repository";
import { verificationEmail, type VerificationEmailKind } from "./verification.email";
import { verificationRepository } from "./verification.repository";

const TOKEN_VALID_HOURS = 24;
export const RESEND_COOLDOWN_MS = 60_000;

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

function verificationLink(token: string): string {
  const base = (env.APP_URL ?? env.WEB_URL ?? "http://localhost:3001").replace(/\/$/, "");
  return `${base}/verificar-email?token=${token}`;
}

async function pendingUser(token: string) {
  const userId = readPendingToken(token);
  const user = userId ? await authRepository.findUserById(userId) : null;
  if (!user) throw new AuthenticationError("Este pedido de verificação expirou. Entra na tua conta para continuares.", "VERIFICATION_SESSION_INVALID");
  return user;
}

type SendResult = "sent" | "failed" | "cooldown" | "verified" | "not-found";

export const verificationService = {
  // Issues a new link (ending the previous one) and emails it to the account's address.
  async send(userId: string, kind: VerificationEmailKind, options: { businessName?: string; ignoreCooldown?: boolean } = {}): Promise<SendResult> {
    const token = randomBytes(32).toString("base64url");
    const now = new Date();
    const issued = await verificationRepository.issueToken(userId, {
      tokenHash: hashToken(token),
      expiresAt: new Date(now.getTime() + TOKEN_VALID_HOURS * 60 * 60_000),
      now,
      cooldownMs: options.ignoreCooldown ? 0 : RESEND_COOLDOWN_MS,
    });
    if (issued.status !== "issued") return issued.status;

    const message = verificationEmail({ kind, name: issued.name, link: verificationLink(token), validHours: TOKEN_VALID_HOURS, businessName: options.businessName });
    const sent = await sendEmail({ to: issued.email, ...message, idempotencyKey: `email-verification/${issued.tokenId}` });
    if (sent) return "sent";

    // Nobody received this link; without it the person can ask again right away.
    await verificationRepository.deleteToken(issued.tokenId);
    return "failed";
  },

  async confirm(token: string): Promise<{ emailVerified: true; role: Role }> {
    const result = await verificationRepository.consumeToken(hashToken(token), new Date());
    switch (result.status) {
      case "invalid":
        throw new ValidationError("Este link de verificação não é válido ou foi substituído por um mais recente.", "VERIFICATION_TOKEN_INVALID");
      case "used":
        throw new ValidationError("Este link de verificação já foi utilizado.", "VERIFICATION_TOKEN_USED");
      case "expired":
        throw new ValidationError("Este link de verificação expirou. Pede um novo e-mail.", "VERIFICATION_TOKEN_EXPIRED");
      case "verified":
        forgetSessionUser(result.userId);
        logSecurityEvent("email_verified", { userId: result.userId });
        return { emailVerified: true, role: result.role };
    }
  },

  async status(verificationToken: string): Promise<EmailVerificationStatusDTO> {
    const user = await pendingUser(verificationToken);
    return user.emailVerified
      ? { emailVerified: true, email: null, canChangeEmail: false }
      : { emailVerified: false, email: user.email, canChangeEmail: user.role !== "EMPLOYEE" };
  },

  // For whoever proved the password: says what really happened.
  async resend(verificationToken: string): Promise<{ emailVerified: boolean; sent: boolean }> {
    const user = await pendingUser(verificationToken);
    const result = await verificationService.send(user.id, "register");
    if (result === "cooldown") throw new AppError("VERIFICATION_RECENTLY_SENT", "Acabámos de te enviar um e-mail. Espera um minuto antes de pedires outro.", 429);
    if (result === "failed") throw new AppError("EMAIL_SEND_FAILED", "Não foi possível enviar o e-mail agora. Tenta novamente daqui a pouco.", 502);
    return { emailVerified: result === "verified", sent: result === "sent" };
  },

  // For anyone typing an address: the answer is the same, and given before any of this work
  // is done, whether or not the address has an account.
  resendByEmail(email: string): void {
    void (async () => {
      const user = await authRepository.findUserByEmail(email);
      if (user && !user.emailVerified) await verificationService.send(user.id, "register");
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
