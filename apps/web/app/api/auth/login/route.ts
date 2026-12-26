import { apiProxyFetch, writeSession } from "@/lib/api-proxy";
import { clearPendingVerification, writePendingVerification } from "@/lib/email-verification";

export async function POST(request: Request) {
  const body = await request.text();
  const response = await apiProxyFetch("/auth/login", { method: "POST", body }, { withSession: false }).catch(() => null);
  const json = response ? await response.json().catch(() => null) : null;

  if (!response || !json) {
    return Response.json({ error: "Serviço temporariamente indisponível. Tente novamente." }, { status: 503 });
  }

  if (!response.ok || !json.success) {
    // The password was right, but the API gives no session before the email is verified.
    if (json.error?.code === "EMAIL_NOT_VERIFIED") await writePendingVerification(json.error.details?.verificationToken);

    return Response.json(
      { error: json.error?.message ?? "Email ou palavra-passe incorretos.", code: json.error?.code },
      { status: response.ok ? 502 : response.status },
    );
  }

  await writeSession({ accessToken: json.data.accessToken, refreshToken: json.data.refreshToken });
  await clearPendingVerification();
  return Response.json({ user: json.data.user });
}
