import { apiProxyFetch } from "@/lib/api-proxy";

// The link in the email opens /verificar-email, which sends its token here. Only the API
// decides whether it is valid.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token : "";

  const response = await apiProxyFetch("/auth/email-verification/confirm", {
    method: "POST",
    body: JSON.stringify({ token }),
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
  return Response.json({ emailVerified: true, role: json.data.role });
}
