import type { Role } from "@slotix/types";
import { prisma } from "../../config/database";
import { requireId } from "../../shared/utils/requireId";
import { releaseAbandonedEmail } from "./pendingAccounts";

export type IssueResult = { status: "issued"; tokenId: string; email: string; name: string } | { status: "cooldown" | "verified" | "not-found" };
export type ConsumeResult = { status: "verified"; userId: string; role: Role } | { status: "invalid" | "used" | "expired" };

export const verificationRepository = {
  // Replaces the account's unused link by a new one. The user row is locked, so two requests
  // at once can neither leave two live links nor get around the cooldown.
  issueToken(userId: string, data: { tokenHash: string; expiresAt: Date; now: Date; cooldownMs: number }): Promise<IssueResult> {
    return prisma.$transaction(async (tx): Promise<IssueResult> => {
      const [user] = await tx.$queryRaw<{ email: string; name: string; emailVerified: boolean }[]>`
        SELECT "email", "name", "emailVerified" FROM "users" WHERE "id" = ${requireId(userId, "userId")} AND "deletedAt" IS NULL FOR UPDATE`;
      if (!user) return { status: "not-found" };
      if (user.emailVerified) return { status: "verified" };

      const recent = await tx.emailVerificationToken.findFirst({
        where: { userId, usedAt: null, createdAt: { gt: new Date(data.now.getTime() - data.cooldownMs) } },
        select: { id: true },
      });
      if (recent) return { status: "cooldown" };

      await tx.emailVerificationToken.deleteMany({ where: { userId, usedAt: null } });
      const token = await tx.emailVerificationToken.create({
        data: { userId, email: user.email, tokenHash: data.tokenHash, expiresAt: data.expiresAt, createdAt: data.now },
      });
      return { status: "issued", tokenId: token.id, email: user.email, name: user.name };
    });
  },

  deleteToken(id: string) {
    return prisma.emailVerificationToken.deleteMany({ where: { id, usedAt: null } });
  },

  /*
   * The only place an account signed up with a password becomes verified. Using the token,
   * marking the account and opening the space it asked for happen together or not at all.
   */
  consumeToken(tokenHash: string, now: Date): Promise<ConsumeResult> {
    return prisma.$transaction(async (tx): Promise<ConsumeResult> => {
      const found = await tx.emailVerificationToken.findUnique({ where: { tokenHash }, select: { userId: true } });
      if (!found) return { status: "invalid" };
      // The account's row is locked before the link is read, in the same order as issueToken and
      // releaseAbandonedEmail: the link may have been replaced or ended while waiting for it.
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${found.userId} FOR UPDATE`;
      const token = await tx.emailVerificationToken.findUnique({ where: { tokenHash } });
      if (!token) return { status: "invalid" };
      if (token.usedAt) return { status: "used" };
      if (token.expiresAt <= now) return { status: "expired" };

      // Of two requests with the same link at the same time, one finds nothing to update.
      const used = await tx.emailVerificationToken.updateMany({ where: { id: token.id, usedAt: null }, data: { usedAt: now } });
      if (used.count !== 1) return { status: "used" };

      // The account must still have the address the link was sent to.
      const verified = await tx.user.updateMany({
        where: { id: token.userId, email: token.email, deletedAt: null },
        data: { emailVerified: true, emailVerifiedAt: now },
      });
      if (verified.count !== 1) return { status: "invalid" };

      const pending = await tx.pendingBusiness.findUnique({ where: { userId: token.userId } });
      if (pending) {
        await tx.business.create({ data: { ownerId: token.userId, name: pending.name, category: pending.category } });
        await tx.user.update({ where: { id: token.userId }, data: { role: "OWNER" } });
        await tx.pendingBusiness.delete({ where: { userId: token.userId } });
      }

      const user = await tx.user.findUniqueOrThrow({ where: { id: token.userId }, select: { id: true, role: true } });
      return { status: "verified", userId: user.id, role: user.role };
    });
  },

  // Only while the address is unconfirmed; links sent to the old one stop working.
  changeUnverifiedEmail(userId: string, email: string): Promise<boolean> {
    return prisma.$transaction(async (tx) => {
      const unverified = { id: requireId(userId, "userId"), emailVerified: false, deletedAt: null };
      if ((await tx.user.count({ where: unverified })) !== 1) return false;
      await releaseAbandonedEmail(tx, email);
      const changed = await tx.user.updateMany({ where: unverified, data: { email } });
      if (changed.count !== 1) return false;
      await tx.emailVerificationToken.deleteMany({ where: { userId, usedAt: null } });
      return true;
    });
  },
};
