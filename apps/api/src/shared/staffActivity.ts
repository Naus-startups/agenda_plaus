import type { PaymentMethod, StaffActivityType } from "@slotix/types";
import { prisma } from "../config/database";

export interface StaffActivityData {
  appointmentId?: string;
  amount?: number;
  method?: PaymentMethod;
  // Free text for the owner (the client added, the old time…). Never a password or a code.
  details?: string;
}

/*
 * What a cashier did, for the owner's "Operadores de caixa" page. Only accounts that work for a
 * space and sign in are recorded: called with anyone else (the owner, a client) it does nothing,
 * so services don't have to check. Called after the action succeeded, and never throws: losing a
 * line of the log must not undo or refuse what was done.
 */
export async function recordStaffActivity(userId: string, type: StaffActivityType, data: StaffActivityData = {}): Promise<void> {
  try {
    const professional = await prisma.professional.findFirst({
      where: { userId, user: { role: "EMPLOYEE", loginEnabled: true } },
      select: { businessId: true },
    });
    if (!professional) return;
    await prisma.staffActivity.create({ data: { businessId: professional.businessId, userId, type, ...data, details: data.details?.slice(0, 300) } });
  } catch (error) {
    console.error(`[atividade] não foi possível registar ${type}.`, error);
  }
}
