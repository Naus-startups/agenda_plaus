import { apiProxyFetch } from "@/lib/api-proxy";

// Asks for the link to choose a new password. The API only sends it to an address with an
// account, and says so when there is none.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

  const response = await apiProxyFetch("/auth/password-reset/request", {
    method: "POST",
    body: JSON.stringify({ email }),
  }).catch(() => null);
  const json = response ? await response.json().catch(() => null) : null;

  if (!response || !json) {
    return Response.json({ error: "Serviço temporariamente indisponível. Tenta novamente.", code: "UNAVAILABLE" }, { status: 503 });
  }
  if (!response.ok || !json.success) {
    // The API's validation messages name fields; the only field here is the address.
    const invalid = json.error?.code === "VALIDATION_ERROR";
    return Response.json(
      { error: invalid ? "Indica um e-mail válido." : (json.error?.message ?? "Não foi possível enviar o e-mail."), code: json.error?.code },
      { status: response.ok ? 502 : response.status },
    );
  }
  return Response.json({ message: json.data.message });
}
