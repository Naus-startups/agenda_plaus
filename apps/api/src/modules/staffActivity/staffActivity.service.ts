import type { StaffActivityPageDTO, StaffActivityType, StaffOperatorDTO } from "@slotix/types";
import { env } from "../../config/env";
import { zonedDayStart } from "../../shared/utils/timezone";
import { assertBusinessOwner, getBusinessOrThrow } from "../businesses";
import { staffActivityRepository, type Period } from "./staffActivity.repository";
import type { StaffActivityQuery, StaffSummaryQuery } from "./staffActivity.schema";

const PAGE_SIZE = 50;
const PASSWORD_TYPES: StaffActivityType[] = ["PASSWORD_CHANGED", "PASSWORD_RESET", "PASSWORD_SET_BY_OWNER"];

function toPeriod({ from, to }: { from: string; to: string }): Period {
  const dayAfter = new Date(Date.parse(to) + 86_400_000).toISOString().slice(0, 10);
  return { start: zonedDayStart(from, env.APP_TIMEZONE), end: zonedDayStart(dayAfter, env.APP_TIMEZONE) };
}

export const staffActivityService = {
  async summary(ownerId: string, query: StaffSummaryQuery): Promise<StaffOperatorDTO[]> {
    const { businessId } = query;
    assertBusinessOwner(await getBusinessOrThrow(businessId), ownerId);

    const period = toPeriod(query);
    const current = await staffActivityRepository.findOperators(businessId);
    const [former, revenue, counts, last] = await Promise.all([
      staffActivityRepository.findFormerOperators(businessId, period, current.map((professional) => professional.user.id)),
      staffActivityRepository.revenueByUser(businessId, period),
      staffActivityRepository.countByType(businessId, period),
      staffActivityRepository.lastOfTypes(businessId, ["LOGIN", ...PASSWORD_TYPES]),
    ]);

    const people = [
      ...current.map(({ id, active, imageUrl, user }) => ({ professionalId: id as string | null, active, imageUrl: imageUrl ?? user.avatarUrl, user })),
      ...former.map((user) => ({ professionalId: null, active: false, imageUrl: user.avatarUrl, user })),
    ];

    return people.map(({ professionalId, active, imageUrl, user }) => {
      const received = revenue.filter((row) => row.receivedById === user.id);
      const mine = counts.filter((row) => row.userId === user.id);
      const times = last.filter((row) => row.userId === user.id && row._max.createdAt);
      const password = times
        .filter((row) => row.type !== "LOGIN")
        .sort((a, b) => b._max.createdAt!.getTime() - a._max.createdAt!.getTime())[0];

      return {
        userId: user.id,
        professionalId,
        name: user.name,
        email: user.email,
        imageUrl,
        active,
        emailVerified: user.emailVerified,
        revenue: received.reduce((sum, row) => sum + (row._sum.amount?.toNumber() ?? 0), 0),
        payments: received.reduce((sum, row) => sum + row._count._all, 0),
        revenueByMethod: Object.fromEntries(received.map((row) => [row.method, row._sum.amount?.toNumber() ?? 0])),
        logins: mine.find((row) => row.type === "LOGIN")?._count._all ?? 0,
        actions: mine.filter((row) => row.type !== "LOGIN" && row.type !== "LOGOUT").reduce((sum, row) => sum + row._count._all, 0),
        lastLoginAt: times.find((row) => row.type === "LOGIN")?._max.createdAt?.toISOString() ?? null,
        passwordChange: password ? { at: password._max.createdAt!.toISOString(), byOwner: password.type === "PASSWORD_SET_BY_OWNER" } : null,
      };
    });
  },

  async list(ownerId: string, query: StaffActivityQuery): Promise<StaffActivityPageDTO> {
    assertBusinessOwner(await getBusinessOrThrow(query.businessId), ownerId);

    const rows = await staffActivityRepository.findEntries(query.businessId, toPeriod(query), { userId: query.userId, cursor: query.cursor, take: PAGE_SIZE + 1 });
    const page = rows.slice(0, PAGE_SIZE);
    return {
      entries: page.map((row) => ({
        id: row.id,
        userId: row.userId,
        userName: row.user.name,
        type: row.type as StaffActivityType,
        amount: row.amount?.toNumber() ?? null,
        method: row.method,
        details: row.details,
        appointment: row.appointment
          ? {
              scheduledAt: row.appointment.scheduledAt.toISOString(),
              clientName: row.appointment.client?.name ?? row.appointment.walkInClient?.name ?? "Cliente",
              serviceName: row.appointment.service.name,
            }
          : null,
        createdAt: row.createdAt.toISOString(),
      })),
      nextCursor: rows.length > PAGE_SIZE ? page[page.length - 1].id : null,
    };
  },
};
