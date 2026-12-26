import { apiProxyFetch, clearSession } from "@/lib/api-proxy";

// The link in the email opens /redefinir-palavra-passe, which sends its token here with the
// new password. Only the API decides whether the token is valid.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: unknown; newPassword?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";

  const response = await apiProxyFetch("/auth/password-reset/confirm", {
    method: "POST",
    body: JSON.stringify({ token, newPassword }),
  }).catch(() => null);
  const json = response ? await response.json().catch(() => null) : null;

  if (!response || !json) {
    return Response.json({ error: "Serviço temporariamente indisponível. Tenta novamente.", code: "UNAVAILABLE" }, { status: 503 });
  }
  if (!response.ok || !json.success) {
    // The page already checks the length: what is left for the API to refuse is a common one.
    const weak = json.error?.code === "VALIDATION_ERROR";
    return Response.json(
      { error: weak ? "Esta palavra-passe é demasiado comum. Escolhe outra." : (json.error?.message ?? "Não foi possível mudar a palavra-passe."), code: json.error?.code },
      { status: response.ok ? 502 : response.status },
    );
  }
  // The API has just ended every session of the account. A cookie left here would send the
  // person from the login page to a dashboard that no longer lets them in.
  await clearSession();
  return Response.json({ passwordReset: true, role: json.data.role });
}
