import type { StaffOperatorDTO } from "@slotix/types";
import { requireOwner } from "@/lib/auth";
import { apiCall, errorResponse, fromApiMethod } from "@/lib/dashboard-api";

// What each cashier of the owner's space received and did in a period (?from=&to=, days).
// The API checks the owner again and validates the dates.
export async function GET(request: Request) {
  try {
    const owner = await requireOwner();
    const { searchParams } = new URL(request.url);
    const query = new URLSearchParams({ businessId: owner.businessId ?? "", from: searchParams.get("from") ?? "", to: searchParams.get("to") ?? "" });

    const operators = await apiCall<StaffOperatorDTO[]>(`/staff-activity/summary?${query}`);
    return Response.json({
      operators: operators.map(({ revenueByMethod, ...operator }) => ({
        ...operator,
        revenueByMethod: Object.fromEntries(
          Object.entries(revenueByMethod).map(([method, total]) => [fromApiMethod(method as keyof StaffOperatorDTO["revenueByMethod"]), total]),
        ),
      })),
    });
  } catch (error) {
    return errorResponse(error, "Não foi possível carregar os operadores de caixa.");
  }
}
