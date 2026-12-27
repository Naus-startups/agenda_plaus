import type { Prisma } from "@prisma/client";
import type { Role } from "@slotix/types";
import { prisma } from "../../config/database";
import { requireId } from "../../shared/utils/requireId";
import { releaseAbandonedEmail } from "./pendingAccounts";

export type IssueResult = { status: "issued"; email: string; name: string; loginEnabled: boolean } | { status: "cooldown" | "limited" | "verified" | "not-found" };
type Verified = { status: "verified"; userId: string; role: Role; loginEnabled: boolean };
export type ConsumeResult = Verified | { status: "invalid" | "used" | "expired" };
export type ConsumeCodeResult = ConsumeResult | { status: "exhausted" };

const HOUR_MS = 60 * 60_000;

/*
 * Marks the account verified and opens the space it asked for at sign-up. Only for whoever has
 * just proved, with a message sent to `email`, that the address is theirs, and inside the
 * transaction that uses that proof. False if the account no longer has that address.
 */
export async function markEmailVerified(tx: Prisma.TransactionClient, userId: string, email: string, now: Date): Promise<boolean> {
  const verified = await tx.user.updateMany({
    where: { id: userId, email, deletedAt: null },
    data: { emailVerified: true, emailVerifiedAt: now },
  });
  if (verified.count !== 1) return false;

  const pending = await tx.pendingBusiness.findUnique({ where: { userId } });
  if (pending) {
    // The phone given at sign-up starts as the space's too; the owner can change it in Configurações.
    const { phone } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { phone: true } });
    await tx.business.create({ data: { ownerId: userId, name: pending.name, category: pending.category, phone } });
    await tx.user.update({ where: { id: userId }, data: { role: "OWNER" } });
    await tx.pendingBusiness.delete({ where: { userId } });
  }
  return true;
}

/*
 * Using the code (or link), marking the account and opening the space it asked for happen
 * together or not at all. The caller holds the lock on the account's row.
 */
async function verifyAccount(tx: Prisma.TransactionClient, token: { id: string; userId: string; email: string }, now: Date): Promise<ConsumeResult> {
  const used = await tx.emailVerificationToken.updateMany({ where: { id: token.id, usedAt: null, revokedAt: null }, data: { usedAt: now } });
  if (used.count !== 1) return { status: "used" };

  // The account must still have the address the email was sent to.
  if (!(await markEmailVerified(tx, token.userId, token.email, now))) return { status: "invalid" };

  const user = await tx.user.findUniqueOrThrow({ where: { id: token.userId }, select: { id: true, role: true, loginEnabled: true } });
  return { status: "verified", userId: user.id, role: user.role, loginEnabled: user.loginEnabled };
}

export const verificationRepository = {
  // Replaces the account's unused code by a new one. The user row is locked, so two requests
  // at once can neither leave two live codes nor get around the limits.
  issueToken(
    userId: string,
    data: { id: string; tokenHash: string; expiresAt: Date; now: Date; cooldownMs: number; maxPerHour: number; maxPerDay: number },
  ): Promise<IssueResult> {
    return prisma.$transaction(async (tx): Promise<IssueResult> => {
      const [user] = await tx.$queryRaw<{ email: string; name: string; emailVerified: boolean; loginEnabled: boolean }[]>`
        SELECT "email", "name", "emailVerified", "loginEnabled" FROM "users" WHERE "id" = ${requireId(userId, "userId")} AND "deletedAt" IS NULL FOR UPDATE`;
      if (!user) return { status: "not-found" };
      if (user.emailVerified) return { status: "verified" };

      const recent = await tx.emailVerificationToken.findFirst({
        where: { userId, usedAt: null, revokedAt: null, createdAt: { gt: new Date(data.now.getTime() - data.cooldownMs) } },
        select: { id: true },
      });
      if (recent) return { status: "cooldown" };

      const sentSince = (ms: number) => tx.emailVerificationToken.count({ where: { userId, createdAt: { gt: new Date(data.now.getTime() - ms) } } });
      if ((await sentSince(HOUR_MS)) >= data.maxPerHour || (await sentSince(24 * HOUR_MS)) >= data.maxPerDay) return { status: "limited" };

      await tx.emailVerificationToken.deleteMany({ where: { userId, usedAt: null, createdAt: { lt: new Date(data.now.getTime() - 24 * HOUR_MS) } } });
      await tx.emailVerificationToken.updateMany({ where: { userId, usedAt: null, revokedAt: null }, data: { revokedAt: data.now } });
      await tx.emailVerificationToken.create({
        data: { id: data.id, userId, email: user.email, tokenHash: data.tokenHash, expiresAt: data.expiresAt, createdAt: data.now },
      });
      return { status: "issued", email: user.email, name: user.name, loginEnabled: user.loginEnabled };
    });
  },

  deleteToken(id: string) {
    return prisma.emailVerificationToken.deleteMany({ where: { id, usedAt: null } });
  },

  // The code last sent to the account, unless it was replaced or already used.
  findLiveToken(userId: string) {
    return prisma.emailVerificationToken.findFirst({
      where: { userId: requireId(userId, "userId"), usedAt: null, revokedAt: null },
      orderBy: { createdAt: "desc" },
    });
  },

  /*
   * A code typed for this account. Only the last one sent counts, and each wrong one is
   * recorded against it: once there are `maxAttempts`, not even the right one works. With the
   * account's row locked, simultaneous guesses are counted one by one.
   */
  consumeCode(userId: string, data: { matches: (token: { id: string; tokenHash: string }) => boolean; maxAttempts: number; now: Date }): Promise<ConsumeCodeResult> {
    return prisma.$transaction(async (tx): Promise<ConsumeCodeResult> => {
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${requireId(userId, "userId")} FOR UPDATE`;
      const token = await tx.emailVerificationToken.findFirst({ where: { userId, revokedAt: null }, orderBy: { createdAt: "desc" } });
      if (!token) return { status: "invalid" };
      if (token.attempts >= data.maxAttempts) return { status: "exhausted" };

      if (!data.matches(token)) {
        await tx.emailVerificationToken.update({ where: { id: token.id }, data: { attempts: { increment: 1 } } });
        return { status: token.attempts + 1 >= data.maxAttempts ? "exhausted" : "invalid" };
      }
      if (token.usedAt) return { status: "used" };
      if (token.expiresAt <= data.now) return { status: "expired" };
      return verifyAccount(tx, token, data.now);
    });
  },

  // The links sent before codes existed, for as long as they last (24 hours).
  consumeToken(tokenHash: string, now: Date): Promise<ConsumeResult> {
    return prisma.$transaction(async (tx): Promise<ConsumeResult> => {
      const found = await tx.emailVerificationToken.findUnique({ where: { tokenHash }, select: { userId: true } });
      if (!found) return { status: "invalid" };
      // The account's row is locked before the link is read, in the same order as issueToken and
      // releaseAbandonedEmail: the link may have been replaced or ended while waiting for it.
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${found.userId} FOR UPDATE`;
      const token = await tx.emailVerificationToken.findUnique({ where: { tokenHash } });
      if (!token || token.revokedAt) return { status: "invalid" };
      if (token.usedAt) return { status: "used" };
      if (token.expiresAt <= now) return { status: "expired" };

      return verifyAccount(tx, token, now);
    });
  },

  // Only while the address is unconfirmed; codes sent to the old one stop working.
  changeUnverifiedEmail(userId: string, email: string): Promise<boolean> {
    return prisma.$transaction(async (tx) => {
      const unverified = { id: requireId(userId, "userId"), emailVerified: false, deletedAt: null };
      if ((await tx.user.count({ where: unverified })) !== 1) return false;
      await releaseAbandonedEmail(tx, email);
      const changed = await tx.user.updateMany({ where: unverified, data: { email } });
      if (changed.count !== 1) return false;
      await tx.emailVerificationToken.updateMany({ where: { userId, usedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
      return true;
    });
  },
};
