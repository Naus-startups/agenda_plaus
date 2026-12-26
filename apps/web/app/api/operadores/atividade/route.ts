import type { StaffActivityPageDTO } from "@slotix/types";
import { requireOwner } from "@/lib/auth";
import { apiCall, errorResponse, fromApiMethod } from "@/lib/dashboard-api";

// The log of what the cashiers did, a page at a time (?cursor=), optionally of one of them.
export async function GET(request: Request) {
  try {
    const owner = await requireOwner();
    const { searchParams } = new URL(request.url);
    const query = new URLSearchParams({ businessId: owner.businessId ?? "", from: searchParams.get("from") ?? "", to: searchParams.get("to") ?? "" });
    for (const name of ["userId", "cursor"]) {
      const value = searchParams.get(name);
      if (value) query.set(name, value);
    }

    const page = await apiCall<StaffActivityPageDTO>(`/staff-activity?${query}`);
    return Response.json({
      entries: page.entries.map((entry) => ({ ...entry, method: entry.method && fromApiMethod(entry.method) })),
      nextCursor: page.nextCursor,
    });
  } catch (error) {
    return errorResponse(error, "Não foi possível carregar a atividade.");
  }
}
