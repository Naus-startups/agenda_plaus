import { z } from "zod";
import { staffActivityQuerySchema, staffSummaryQuerySchema } from "../../modules/staffActivity/staffActivity.schema";
import { authErrors, bearerAuth, commonErrors, forbiddenError, registry, successResponse } from "../registry";

const method = z.enum(["CASH", "CARD", "MULTICAIXA", "BANK_TRANSFER", "OTHER"]);

registry.registerPath({
  method: "get",
  path: "/staff-activity/summary",
  tags: ["Professionals"],
  summary: "Faturação, entradas e última mudança de senha de cada operador de caixa (dono)",
  description: "`from` e `to` são dias (AAAA-MM-DD), ambos incluídos. Só contam os pagamentos registados desde que se guarda quem os recebeu. As senhas nunca são devolvidas.",
  security: bearerAuth,
  request: { query: staffSummaryQuerySchema },
  responses: {
    200: successResponse(
      z.array(
        z.object({
          userId: z.guid(),
          professionalId: z.guid().nullable(),
          name: z.string(),
          email: z.string(),
          imageUrl: z.string().nullable(),
          active: z.boolean(),
          emailVerified: z.boolean(),
          revenue: z.number(),
          payments: z.number(),
          revenueByMethod: z.partialRecord(method, z.number()),
          logins: z.number(),
          actions: z.number(),
          lastLoginAt: z.string().nullable(),
          passwordChange: z.object({ at: z.string(), byOwner: z.boolean() }).nullable(),
        }),
      ),
    ),
    ...commonErrors,
    ...authErrors,
    ...forbiddenError,
  },
});

registry.registerPath({
  method: "get",
  path: "/staff-activity",
  tags: ["Professionals"],
  summary: "O que os operadores de caixa fizeram, do mais recente para o mais antigo (dono)",
  security: bearerAuth,
  request: { query: staffActivityQuerySchema },
  responses: {
    200: successResponse(
      z.object({
        entries: z.array(
          z.object({
            id: z.guid(),
            userId: z.guid(),
            userName: z.string(),
            type: z.string(),
            amount: z.number().nullable(),
            method: method.nullable(),
            details: z.string().nullable(),
            appointment: z.object({ scheduledAt: z.string(), clientName: z.string(), serviceName: z.string() }).nullable(),
            createdAt: z.string(),
          }),
        ),
        nextCursor: z.guid().nullable(),
      }),
    ),
    ...commonErrors,
    ...authErrors,
    ...forbiddenError,
  },
});
