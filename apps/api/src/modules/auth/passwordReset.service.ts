import { createHash, randomBytes } from "node:crypto";
import type { Role } from "@slotix/types";
import { env } from "../../config/env";
import { AppError, AuthorizationError, NotFoundError, ValidationError } from "../../shared/errors";
import { domainEvents } from "../../shared/events/domainEvents";
import { sendEmail } from "../../shared/mailer";
import { logSecurityEvent } from "../../shared/securityLog";
import { recordStaffActivity } from "../../shared/staffActivity";
import { forgetAllSessions, forgetSessionUser } from "../../shared/sessionUsers";
import { hashPassword } from "../../shared/utils/password";
import { authRepository } from "./auth.repository";
import type { ResetPasswordInput } from "./auth.schema";
import { passwordResetEmail } from "./passwordReset.email";
import { passwordResetRepository, type ResetTokenState } from "./passwordReset.repository";

const TOKEN_VALID_MINUTES = 60;
const COOLDOWN_MS = 60_000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function resetLink(token: string): string {
  const base = (env.APP_URL ?? env.WEB_URL ?? "http://localhost:3001").replace(/\/$/, "");
  return `${base}/redefinir-palavra-passe?token=${token}`;
}

function refused(state: Exclude<ResetTokenState, "valid">): ValidationError {
  switch (state) {
    case "invalid":
      return new ValidationError("Este link não é válido ou foi substituído por um mais recente.", "RESET_TOKEN_INVALID");
    case "used":
      return new ValidationError("Este link já foi utilizado.", "RESET_TOKEN_USED");
    case "expired":
      return new ValidationError("Este link expirou. Pede um novo.", "RESET_TOKEN_EXPIRED");
  }
}

const notRegistered = () => new NotFoundError("Este e-mail não está registado no Agenda+. Confirma se o escreveste bem ou cria uma conta.", "EMAIL_NOT_REGISTERED");

export const passwordResetService = {
  // Says what really happened, including that the address has no account. That is a product
  // decision: sign-up already tells it (EMAIL_ALREADY_REGISTERED), and the request limits keep
  // anyone from checking addresses in bulk.
  async request(email: string): Promise<void> {
    const user = await authRepository.findUserByEmail(email);
    if (!user) throw notRegistered();
    if (!user.loginEnabled) throw new AuthorizationError("Esta conta é de funcionário e não tem palavra-passe. Fala com o responsável do espaço.", "LOGIN_NOT_ALLOWED");

    const token = randomBytes(32).toString("base64url");
    const now = new Date();
    const issued = await passwordResetRepository.issueToken(user.id, {
      tokenHash: hashToken(token),
      expiresAt: new Date(now.getTime() + TOKEN_VALID_MINUTES * 60_000),
      now,
      cooldownMs: COOLDOWN_MS,
    });
    if (issued.status === "not-found") throw notRegistered();
    if (issued.status === "cooldown") throw new AppError("RESET_RECENTLY_SENT", "Acabámos de te enviar um e-mail. Espera um minuto antes de pedires outro.", 429);
    logSecurityEvent("password_reset_requested", { userId: user.id });

    const message = passwordResetEmail({ name: issued.name, link: resetLink(token), validMinutes: TOKEN_VALID_MINUTES });
    const sent = await sendEmail({ to: issued.email, ...message, idempotencyKey: `password-reset/${issued.tokenId}` });
    if (sent) return;

    // Nobody received this link; without it the person can ask again right away.
    await passwordResetRepository.deleteToken(issued.tokenId);
    throw new AppError("EMAIL_SEND_FAILED", "Não foi possível enviar o e-mail agora. Tenta novamente daqui a pouco.", 502);
  },

  // Whether the link still works, without using it: the page doesn't show the form otherwise.
  async check(token: string): Promise<void> {
    const state = await passwordResetRepository.tokenState(hashToken(token), new Date());
    if (state !== "valid") throw refused(state);
  },

  // No session comes out of this: the person signs in with the new password.
  async confirm(input: ResetPasswordInput): Promise<{ passwordReset: true; role: Role }> {
    const tokenHash = hashToken(input.token);
    const state = await passwordResetRepository.tokenState(tokenHash, new Date());
    if (state !== "valid") throw refused(state);

    const result = await passwordResetRepository.resetPassword(tokenHash, await hashPassword(input.newPassword), new Date());
    if (result.status !== "reset") throw refused(result.status);

    forgetSessionUser(result.userId);
    forgetAllSessions();
    logSecurityEvent("password_reset", { userId: result.userId });
    if (result.role === "EMPLOYEE") await recordStaffActivity(result.userId, "PASSWORD_RESET");
    if (result.emailVerifiedNow) domainEvents.emitEvent("EmailVerified", { userId: result.userId, role: result.role });
    return { passwordReset: true, role: result.role };
  },
};
