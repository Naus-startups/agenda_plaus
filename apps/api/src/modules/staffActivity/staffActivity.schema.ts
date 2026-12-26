import { z } from "zod";

const MAX_DAYS = 366;
// Calendar days in the app's time zone, both included.
const day = z.iso.date();

const period = z.object({ businessId: z.guid(), from: day, to: day });

function validPeriod({ from, to }: { from: string; to: string }): boolean {
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  return days >= 0 && days < MAX_DAYS;
}
const periodMessage = { message: "O período é inválido (no máximo um ano)." };

export const staffSummaryQuerySchema = period.refine(validPeriod, periodMessage);
export const staffActivityQuerySchema = period
  .extend({ userId: z.guid().optional(), cursor: z.guid().optional() })
  .refine(validPeriod, periodMessage);

export type StaffSummaryQuery = z.infer<typeof staffSummaryQuerySchema>;
export type StaffActivityQuery = z.infer<typeof staffActivityQuerySchema>;
