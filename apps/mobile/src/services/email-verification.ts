import type { EmailVerificationStatusDTO } from "@slotix/types";
import { ApiRequestError, apiFetch, loadVerificationToken, storeVerificationToken } from "./api-client";

/*
 * A verificação do e-mail pendente neste telemóvel. O que fica guardado é só o código que a
 * API dá em vez de uma sessão (diz de que conta se trata); se o e-mail está ou não confirmado
 * pergunta-se sempre à API, nunca se lê daqui.
 */
export interface PendingVerification {
  // null quando não se conseguiu falar com o servidor.
  email: string | null;
  canChangeEmail: boolean;
  // Segundos que faltam; null quando nenhum código enviado ainda serve.
  codeExpiresIn: number | null;
  resendAvailableIn: number;
}

const listeners = new Set<() => void>();

// Avisa a barra "E-mail não verificado" de que há uma verificação nova, ou de que terminou.
export function onVerificationChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function setPendingVerification(token: string | null): Promise<void> {
  await storeVerificationToken(token);
  listeners.forEach((listener) => listener());
}

// Um início de sessão recusado por o e-mail não estar verificado traz o código da verificação.
export async function rememberUnverified(error: unknown): Promise<void> {
  if (!(error instanceof ApiRequestError) || error.code !== "EMAIL_NOT_VERIFIED") return;
  const token = error.details?.verificationToken;
  if (typeof token === "string") await setPendingVerification(token);
}

// null = não há nada por verificar. Sem rede, a verificação continua pendente.
export async function getPendingVerification(): Promise<PendingVerification | null> {
  const verificationToken = await loadVerificationToken();
  if (!verificationToken) return null;

  try {
    const status = await apiFetch<EmailVerificationStatusDTO>("/auth/email-verification/status", {
      method: "POST",
      body: JSON.stringify({ verificationToken }),
    });
    if (!status.emailVerified) {
      return {
        email: status.email,
        canChangeEmail: status.canChangeEmail,
        codeExpiresIn: status.codeExpiresIn ?? null,
        resendAvailableIn: status.resendAvailableIn ?? 0,
      };
    }
    await storeVerificationToken(null);
    return null;
  } catch (error) {
    if (error instanceof ApiRequestError && error.code === "VERIFICATION_SESSION_INVALID") {
      await storeVerificationToken(null);
      return null;
    }
    return { email: null, canChangeEmail: false, codeExpiresIn: null, resendAvailableIn: 0 };
  }
}

// O código recebido por e-mail. Confirmar não inicia sessão: a seguir entra-se com a palavra-passe.
export async function confirmVerificationCode(input: { email: string; code: string }): Promise<void> {
  const verificationToken = await loadVerificationToken();
  await apiFetch("/auth/email-verification/confirm", {
    method: "POST",
    body: JSON.stringify({ ...input, ...(verificationToken ? { verificationToken } : {}) }),
  });
  await setPendingVerification(null);
}

export async function resendVerification(): Promise<{ emailVerified: boolean }> {
  const verificationToken = await loadVerificationToken();
  return apiFetch("/auth/email-verification/resend", { method: "POST", body: JSON.stringify({ verificationToken }) });
}

export async function changeUnverifiedEmail(input: { email: string; password: string }): Promise<{ emailSent: boolean }> {
  const verificationToken = await loadVerificationToken();
  return apiFetch("/auth/email-verification/change-email", { method: "POST", body: JSON.stringify({ verificationToken, ...input }) });
}
