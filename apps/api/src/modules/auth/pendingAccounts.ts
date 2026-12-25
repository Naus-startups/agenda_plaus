import type { Prisma } from "@prisma/client";
import { logSecurityEvent } from "../../shared/securityLog";
import { normalizeEmail } from "../../shared/utils/email";

/*
 * An address typed at a sign-up that nobody ever confirmed doesn't belong to that account
 * forever: after 7 days, whoever signs up with it (or is invited with it) gets a new account,
 * and the abandoned one lets go of the address. Until someone asks for it nothing happens, so
 * a late confirmation still works.
 *
 * The new account takes nothing over: it has its own id and password, starts unverified, and
 * the old one is closed (deletedAt), which ends its links and its pending-verification token.
 */
const PENDING_DAYS = 7;

// Never verified, and never used for anything. The conditions after the date matter: the API
// from before email verification left accounts with emailVerified = false that do have
// sessions, spaces or bookings, and an employee waiting to confirm belongs to their space.
export function releasableAccount(now: Date): Prisma.UserWhereInput {
  return {
    emailVerified: false,
    emailVerifiedAt: null,
    deletedAt: null,
    createdAt: { lt: new Date(now.getTime() - PENDING_DAYS * 24 * 60 * 60_000) },
    role: { in: ["CUSTOMER", "EMPLOYEE"] },
    professionalProfile: { is: null },
    ownedBusinesses: { none: {} },
    refreshTokens: { none: {} },
    appointments: { none: {} },
    payments: { none: {} },
    reviews: { none: {} },
    clientOf: { none: {} },
    loyaltyMemberships: { none: {} },
  };
}

/*
 * Frees `email` if an abandoned account holds it. Runs in the transaction that then uses the
 * address, so if that fails nothing was released. The row is locked first, as every change to
 * an unverified account does: a confirmation arriving at the same time either comes first (and
 * the account is no longer released) or finds its link gone.
 */
export async function releaseAbandonedEmail(tx: Prisma.TransactionClient, email: string): Promise<void> {
  const holders = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "users" WHERE lower("email") = lower(${normalizeEmail(email)}) AND "deletedAt" IS NULL FOR UPDATE`;

  const now = new Date();
  for (const { id } of holders) {
    const released = await tx.user.updateMany({
      where: { id, ...releasableAccount(now) },
      data: { email: `expirada-${id}@contas.invalid`, deletedAt: now },
    });
    if (released.count === 0) continue;
    await tx.emailVerificationToken.deleteMany({ where: { userId: id } });
    logSecurityEvent("unverified_email_released", { userId: id });
  }
}
