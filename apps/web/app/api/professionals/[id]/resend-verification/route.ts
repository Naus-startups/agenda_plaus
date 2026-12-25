import { requireOwner } from "@/lib/auth";
import { apiCall, errorResponse } from "@/lib/dashboard-api";

type Context = { params: Promise<{ id: string }> };

// The owner can have the verification email sent again to an employee, never confirm it for
// them. The API checks the employee belongs to this owner.
export async function POST(_request: Request, { params }: Context) {
  try {
    await requireOwner();
    const { id } = await params;

    const result = await apiCall<{ emailVerified: boolean; sent: boolean }>(`/professionals/${encodeURIComponent(id)}/resend-verification`, { method: "POST" });

    return Response.json({ success: true, emailVerified: result.emailVerified });
  } catch (error) {
    return errorResponse(error, "Não foi possível reenviar o e-mail de verificação.");
  }
}
