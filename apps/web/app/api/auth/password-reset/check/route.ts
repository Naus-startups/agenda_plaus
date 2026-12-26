import { apiProxyFetch } from "@/lib/api-proxy";

// Asked when /redefinir-palavra-passe opens: whether the link still works. It doesn't use it.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token : "";

  const response = await apiProxyFetch("/auth/password-reset/check", {
    method: "POST",
    body: JSON.stringify({ token }),
  }).catch(() => null);
  const json = response ? await response.json().catch(() => null) : null;

  if (!response || !json) {
    return Response.json({ error: "Serviço temporariamente indisponível. Tenta novamente.", code: "UNAVAILABLE" }, { status: 503 });
  }
  if (!response.ok || !json.success) {
    return Response.json(
      { error: json.error?.message ?? "Não foi possível concluir o pedido. Tenta novamente.", code: json.error?.code },
      { status: response.ok ? 502 : response.status },
    );
  }
  return Response.json({ valid: true });
}
