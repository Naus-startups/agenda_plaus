// Browser side of "esqueci a palavra-passe": calls to this app's own /api/auth/password-reset.
export type PasswordResetResult = { ok: boolean; message: string; code?: string; role?: string };

export async function postPasswordReset(action: "request" | "check" | "confirm", body: Record<string, string>): Promise<PasswordResetResult> {
  try {
    const response = await fetch(`/api/auth/password-reset/${action}`, {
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
    };
  } catch {
    return { ok: false, code: "UNAVAILABLE", message: "Sem ligação ao servidor. Verifica a tua internet e tenta novamente." };
  }
}
