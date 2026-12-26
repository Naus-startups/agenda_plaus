import { apiProxyFetch } from "@/lib/api-proxy";
import { readPendingVerification } from "@/lib/email-verification";

// The code typed in /verificar-email, or the token of a link sent before codes existed. Only
// the API decides whether it is valid.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown; code?: unknown; token?: unknown } | null;
  // Proves this browser knows the account's password, so the API can say more about a refusal.
  const verificationToken = (await readPendingVerification()) ?? undefined;

  const response = await apiProxyFetch("/auth/email-verification/confirm", {
    method: "POST",
    body: JSON.stringify(typeof body?.token === "string" ? { token: body.token } : { email: body?.email, code: body?.code, verificationToken }),
  }).catch(() => null);
  const json = response ? await response.json().catch(() => null) : null;

  if (!response || !json) {
    return Response.json({ error: "Serviço temporariamente indisponível. Tenta novamente.", code: "UNAVAILABLE" }, { status: 503 });
  }
  if (!response.ok || !json.success) {
    return Response.json(
      { error: json.error?.message ?? "Não foi possível verificar o e-mail.", code: json.error?.code },
      { status: response.ok ? 502 : response.status },
    );
  }
  return Response.json({ emailVerified: true, role: json.data.role, loginEnabled: json.data.loginEnabled !== false });
}
