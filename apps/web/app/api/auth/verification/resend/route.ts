import { apiProxyFetch } from "@/lib/api-proxy";
import { readPendingVerification } from "@/lib/email-verification";

// Two ways to ask for another email: with an address typed by anyone (the API's answer is the
// same whether or not it has an account), or for the account this browser is waiting on.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown; turnstileToken?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const verificationToken = email ? null : await readPendingVerification();

  if (!email && !verificationToken) {
    return Response.json({ error: "Entra na tua conta para pedires um novo e-mail.", code: "VERIFICATION_SESSION_INVALID" }, { status: 401 });
  }

  const response = await apiProxyFetch("/auth/email-verification/resend", {
    method: "POST",
    body: JSON.stringify(email ? { email, turnstileToken: body?.turnstileToken } : { verificationToken }),
  }).catch(() => null);
  const json = response ? await response.json().catch(() => null) : null;

  if (!response || !json) {
    return Response.json({ error: "Serviço temporariamente indisponível. Tenta novamente.", code: "UNAVAILABLE" }, { status: 503 });
  }
  if (!response.ok || !json.success) {
    return Response.json(
      { error: json.error?.message ?? "Não foi possível enviar o e-mail.", code: json.error?.code },
      { status: response.ok ? 502 : response.status },
    );
  }

  if (email) return Response.json({ message: json.data.message });
  return Response.json({
    message: json.data.emailVerified ? "O teu e-mail já está verificado. Podes entrar na tua conta." : "E-mail enviado. Verifica a tua caixa de entrada.",
  });
}
