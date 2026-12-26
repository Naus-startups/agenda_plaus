// Browser side of the email verification: calls to this app's own /api/auth/verification
// routes. Nothing is stored here; the state always comes from the server.

export type VerificationStatus = {
  pending: boolean;
  email: string | null;
  canChangeEmail: boolean;
  // Seconds left; null when no code sent so far still works.
  codeExpiresIn: number | null;
  resendAvailableIn: number;
};

const REFRESH_EVENT = "email-verification:refresh";

// Asks the bar to read the state again (after a refused login, a confirmation…).
export function refreshVerificationStatus() {
  window.dispatchEvent(new Event(REFRESH_EVENT));
}

export function onVerificationRefresh(listener: () => void) {
  window.addEventListener(REFRESH_EVENT, listener);
  return () => window.removeEventListener(REFRESH_EVENT, listener);
}

// Null when the state couldn't be read: whoever asks keeps what it already shows.
export async function fetchVerificationStatus(): Promise<VerificationStatus | null> {
  try {
    const response = await fetch("/api/auth/verification", { cache: "no-store", credentials: "include" });
    return response.ok ? ((await response.json()) as VerificationStatus) : null;
  } catch {
    return null;
  }
}

export type VerificationResult = { ok: boolean; message: string; code?: string; role?: string; loginEnabled?: boolean };

export async function postVerification(action: "confirm" | "resend" | "change-email", body: Record<string, string> = {}): Promise<VerificationResult> {
  try {
    const response = await fetch(`/api/auth/verification/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => null);
    return {
      ok: response.ok,
      message: (response.ok ? data?.message : data?.error) ?? (response.ok ? "" : "Não foi possível concluir o pedido. Tenta novamente."),
      code: data?.code,
      role: data?.role,
      loginEnabled: data?.loginEnabled,
    };
  } catch {
    return { ok: false, code: "UNAVAILABLE", message: "Sem ligação ao servidor. Verifica a tua internet e tenta novamente." };
  }
}
