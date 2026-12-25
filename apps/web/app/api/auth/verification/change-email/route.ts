import { apiProxyFetch } from "@/lib/api-proxy";
import { readPendingVerification } from "@/lib/email-verification";

// Corrects a mistyped address before it is verified. The API asks for the password again.
export async function POST(request: Request) {
  const verificationToken = await readPendingVerification();
  if (!verificationToken) {
    return Response.json({ error: "Entra na tua conta para alterares o e-mail.", code: "VERIFICATION_SESSION_INVALID" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  const response = await apiProxyFetch("/auth/email-verification/change-email", {
    method: "POST",
    body: JSON.stringify({ verificationToken, email: body?.email, password: body?.password }),
  }).catch(() => null);
  const json = response ? await response.json().catch(() => null) : null;

  if (!response || !json) {
    return Response.json({ error: "Serviço temporariamente indisponível. Tenta novamente.", code: "UNAVAILABLE" }, { status: 503 });
  }
  if (!response.ok || !json.success) {
    return Response.json(
      { error: json.error?.message ?? "Não foi possível alterar o e-mail.", code: json.error?.code },
      { status: response.ok ? 502 : response.status },
    );
  }
  return Response.json({
    emailSent: json.data.emailSent === true,
    message: json.data.emailSent
      ? "E-mail alterado. Enviámos um novo link de verificação."
      : "E-mail alterado, mas não foi possível enviar o link. Usa «Reenviar e-mail de verificação».",
  });
}
