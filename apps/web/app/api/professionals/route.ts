import { isAcceptedImageUrl, UNSUPPORTED_IMAGE_MESSAGE } from "@/lib/image-formats";
import type { ProfessionalDTO } from "@slotix/types";
import { requireOwner, requireStaff } from "@/lib/auth";
import { apiCall, errorJson, errorResponse, formatProfessional, jsonBody, loadProfessionalAccounts } from "@/lib/dashboard-api";

export async function GET() {
  try {
    const user = await requireStaff();
    const [professionals, accounts] = await Promise.all([
      apiCall<ProfessionalDTO[]>(`/professionals?businessId=${user.businessId}`),
      user.role === "OWNER" ? loadProfessionalAccounts(user.businessId) : null,
    ]);

    const visible = user.role === "OWNER" ? professionals : professionals.filter((professional) => professional.active);

    return Response.json(
      visible.sort((a, b) => a.name.localeCompare(b.name, "pt")).map((professional) => formatProfessional(professional, accounts?.get(professional.id))),
    );
  } catch (error) {
    return errorResponse(error, "Não foi possível carregar os profissionais.");
  }
}

// In the API a professional is always a user account: /professionals/invite creates both
// and, only for a cashier, returns a one-time temporary password. Anyone else just confirms
// their email. A password typed in the form is not used.
export async function POST(request: Request) {
  try {
    const owner = await requireOwner();
    const body = (await request.json()) as Record<string, unknown>;

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const specialty = typeof body.specialty === "string" ? body.specialty.trim() : "";
    // A small square JPEG as a data URL, prepared by the form (see PhotoField).
    const photo = typeof body.photo === "string" ? body.photo.trim() : "";
    if (photo && !isAcceptedImageUrl(photo)) return errorJson(UNSUPPORTED_IMAGE_MESSAGE, 400);

    if (typeof body.cashier !== "boolean") return errorJson("Escolha o tipo de funcionário: operador de caixa ou funcionário normal.", 400);
    const cashier = body.cashier;

    if (name.length < 2) return errorJson("O nome do profissional é obrigatório.", 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return errorJson("Informe um email válido.", 400);

    const { professional, temporaryPassword, emailSent } = await apiCall<{ professional: ProfessionalDTO; temporaryPassword: string | null; emailSent?: boolean }>(
      "/professionals/invite",
      jsonBody("POST", {
        businessId: owner.businessId,
        name,
        email,
        cashier,
        // A cashier's email waits until the owner has seen the password and finished.
        sendVerification: !cashier,
        ...(phone ? { phone } : {}),
        ...(specialty ? { specialty } : {}),
        ...(photo ? { imageUrl: photo } : {}),
      }),
    );

    return Response.json(
      {
        success: true,
        message: cashier ? "Profissional cadastrado e acesso ao sistema criado com sucesso." : "Profissional cadastrado com sucesso.",
        accessCreated: cashier,
        temporaryPassword,
        verificationEmailSent: emailSent,
        professional: formatProfessional(professional, { email, phone, cashier }),
        user: null,
      },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error, "Não foi possível cadastrar o profissional.");
  }
}
