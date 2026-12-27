import { matchBusinessCategory } from "@slotix/types";
import { apiProxyFetch } from "@/lib/api-proxy";
import { writePendingVerification } from "@/lib/email-verification";
import { isValidPhone } from "@/lib/phone";

// Creates the account and nothing else: there is no session until the email is verified. The
// space's name and type go along with the registration; the API keeps them and creates the
// space (and the OWNER role) when the person confirms the address.
export async function POST(request: Request) {
  const { company, email, password, category, turnstileToken, ...body } = (await request.json()) as {
    company: string;
    email: string;
    password: string;
    phone?: string;
    category?: string;
    turnstileToken?: string;
  };

  const businessCategory = matchBusinessCategory(category);
  if (!businessCategory) {
    return Response.json({ error: "Escolha o tipo do seu espaço.", code: "CATEGORY_REQUIRED" }, { status: 400 });
  }

  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  if (!isValidPhone(phone)) {
    return Response.json({ error: "O número de telefone não é válido.", code: "PHONE_INVALID" }, { status: 400 });
  }

  const response = await apiProxyFetch("/auth/register", {
    method: "POST",
    // The form only asks for the space's name; the API requires an account name, so it is used for both.
    body: JSON.stringify({ name: company, email, password, phone, company, category: businessCategory, turnstileToken }),
  }).catch(() => null);
  const json = response ? await response.json().catch(() => null) : null;

  if (!response || !json) {
    return Response.json({ error: "Serviço temporariamente indisponível. Tente novamente." }, { status: 503 });
  }
  if (!response.ok || !json.success) {
    return Response.json(
      { error: json.error?.message ?? "Não foi possível criar a conta.", code: json.error?.code },
      { status: response.ok ? 502 : response.status },
    );
  }

  // An API from before email verification answers with a session and ignores the space: it is
  // created here, as it always was. Lets this dashboard be published before the API; can go
  // once every API in use verifies emails.
  if (typeof json.data.accessToken === "string") {
    return createBusinessWithSession(json.data.accessToken, { name: company, category: businessCategory, phone });
  }

  await writePendingVerification(json.data.verificationToken);
  return Response.json({ redirectTo: json.data.emailSent ? "/verificar-email" : "/verificar-email?envio=falhou" }, { status: 201 });
}

async function createBusinessWithSession(accessToken: string, business: { name: string; category: string; phone: string }): Promise<Response> {
  // Retried on a server-side failure: giving up leaves an account with no business, which
  // can't sign in to the dashboard and can't register again with that email.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 1500));
    try {
      const response = await fetch(`${process.env.NEXT_API_URL ?? "http://localhost:3000/api/v1"}/businesses`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(business),
      });
      const json = await response.json();
      if (response.ok && json.success) return Response.json({ redirectTo: "/login" }, { status: 201 });
      if (response.status < 500) break;
    } catch {
      // network error or a non-JSON reply: try again
    }
  }

  return Response.json(
    {
      error: "Conta criada, mas não foi possível registar a empresa. Entre na sua conta e tente novamente em Configurações.",
      code: "BUSINESS_CREATION_FAILED",
    },
    { status: 502 },
  );
}
