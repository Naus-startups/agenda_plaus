import { createHash, randomBytes } from "node:crypto";
import type { Role } from "@slotix/types";
import { env } from "../../config/env";
import { ValidationError } from "../../shared/errors";
import { sendEmail } from "../../shared/mailer";
import { logSecurityEvent } from "../../shared/securityLog";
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

async function sendLink(email: string): Promise<void> {
  const user = await authRepository.findUserByEmail(email);
  if (!user) return;

  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const issued = await passwordResetRepository.issueToken(user.id, {
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + TOKEN_VALID_MINUTES * 60_000),
    now,
    cooldownMs: COOLDOWN_MS,
  });
  if (!issued) return;
  logSecurityEvent("password_reset_requested", { userId: user.id });

  const message = passwordResetEmail({ name: issued.name, link: resetLink(token), validMinutes: TOKEN_VALID_MINUTES });
  const sent = await sendEmail({ to: issued.email, ...message, idempotencyKey: `password-reset/${issued.tokenId}` });
  // Nobody received this link; without it the person can ask again right away.
  if (!sent) await passwordResetRepository.deleteToken(issued.tokenId);
}

export const passwordResetService = {
  // Anyone can type any address: the answer is the same, and given before any of this work is
  // done, so neither it nor the time it takes says whether the address has an account.
  request(email: string): void {
    void sendLink(email).catch((error) => console.error("[email] recuperação da palavra-passe falhou.", error));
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
    return { passwordReset: true, role: result.role };
  },
};
