import { prisma } from "../../config/database";

export interface Period {
  start: Date;
  end: Date;
}

const operatorUser = { id: true, name: true, email: true, avatarUrl: true, emailVerified: true } as const;

export const staffActivityRepository = {
  // Who signs in today.
  findOperators(businessId: string) {
    return prisma.professional.findMany({
      where: { businessId, user: { role: "EMPLOYEE", loginEnabled: true } },
      select: { id: true, active: true, imageUrl: true, user: { select: operatorUser } },
      orderBy: { createdAt: "asc" },
    });
  },

  // Who did something in the period but is no longer on the team.
  findFormerOperators(businessId: string, { start, end }: Period, currentIds: string[]) {
    return prisma.user.findMany({
      where: { id: { notIn: currentIds }, staffActivities: { some: { businessId, createdAt: { gte: start, lt: end } } } },
      select: operatorUser,
    });
  },

  // Money received by each person. Refunded payments are no longer PAID, so they don't count.
  revenueByUser(businessId: string, { start, end }: Period) {
    return prisma.payment.groupBy({
      by: ["receivedById", "method"],
      where: { businessId, status: "PAID", receivedById: { not: null }, paidAt: { gte: start, lt: end } },
      _sum: { amount: true },
      _count: { _all: true },
    });
  },

  countByType(businessId: string, { start, end }: Period) {
    return prisma.staffActivity.groupBy({
      by: ["userId", "type"],
      where: { businessId, createdAt: { gte: start, lt: end } },
      _count: { _all: true },
    });
  },

  // The last time of each, whatever the period.
  lastOfTypes(businessId: string, types: string[]) {
    return prisma.staffActivity.groupBy({
      by: ["userId", "type"],
      where: { businessId, type: { in: types } },
      _max: { createdAt: true },
    });
  },

  findEntries(businessId: string, { start, end }: Period, options: { userId?: string; cursor?: string; take: number }) {
    return prisma.staffActivity.findMany({
      where: { businessId, userId: options.userId, createdAt: { gte: start, lt: end } },
      include: {
        user: { select: { name: true } },
        appointment: {
          select: {
            scheduledAt: true,
            client: { select: { name: true } },
            walkInClient: { select: { name: true } },
            service: { select: { name: true } },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: options.take,
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
    });
  },
};
