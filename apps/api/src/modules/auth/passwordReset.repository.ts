import type { Role } from "@slotix/types";
import { prisma } from "../../config/database";
import { requireId } from "../../shared/utils/requireId";
import { markEmailVerified } from "./verification.repository";

export type IssueResult = { status: "issued"; tokenId: string; email: string; name: string } | { status: "cooldown" } | { status: "not-found" };
export type ResetTokenState = "valid" | "invalid" | "used" | "expired";
export type ResetResult = { status: "reset"; userId: string; role: Role; emailVerifiedNow: boolean } | { status: Exclude<ResetTokenState, "valid"> };

function stateOf(token: { usedAt: Date | null; expiresAt: Date } | null, now: Date): ResetTokenState {
  if (!token) return "invalid";
  if (token.usedAt) return "used";
  return token.expiresAt <= now ? "expired" : "valid";
}

export const passwordResetRepository = {
  // Replaces the account's unused link by a new one. The user row is locked, so two requests
  // at once can neither leave two live links nor get around the cooldown.
  issueToken(userId: string, data: { tokenHash: string; expiresAt: Date; now: Date; cooldownMs: number }): Promise<IssueResult> {
    return prisma.$transaction(async (tx): Promise<IssueResult> => {
      const [user] = await tx.$queryRaw<{ email: string; name: string }[]>`
        SELECT "email", "name" FROM "users" WHERE "id" = ${requireId(userId, "userId")} AND "deletedAt" IS NULL FOR UPDATE`;
      if (!user) return { status: "not-found" };

      const recent = await tx.passwordResetToken.findFirst({
        where: { userId, usedAt: null, createdAt: { gt: new Date(data.now.getTime() - data.cooldownMs) } },
        select: { id: true },
      });
      if (recent) return { status: "cooldown" };

      await tx.passwordResetToken.deleteMany({ where: { userId, usedAt: null } });
      const token = await tx.passwordResetToken.create({
        data: { userId, email: user.email, tokenHash: data.tokenHash, expiresAt: data.expiresAt, createdAt: data.now },
      });
      return { status: "issued", tokenId: token.id, email: user.email, name: user.name };
    });
  },

  deleteToken(id: string) {
    return prisma.passwordResetToken.deleteMany({ where: { id, usedAt: null } });
  },

  // A first look, before paying for the password's hash. resetPassword decides.
  async tokenState(tokenHash: string, now: Date): Promise<ResetTokenState> {
    return stateOf(await prisma.passwordResetToken.findUnique({ where: { tokenHash } }), now);
  },

  /*
   * Using the link, changing the password and ending every session happen together or not at
   * all. The link reached the address's inbox, so an account still waiting to be verified
   * becomes verified too: without it, the person would need a second email to get in.
   */
  resetPassword(tokenHash: string, passwordHash: string, now: Date): Promise<ResetResult> {
    return prisma.$transaction(async (tx): Promise<ResetResult> => {
      const found = await tx.passwordResetToken.findUnique({ where: { tokenHash }, select: { userId: true } });
      if (!found) return { status: "invalid" };
      // The account's row is locked before the link is read, in the same order as issueToken.
      const [user] = await tx.$queryRaw<{ email: string; emailVerified: boolean }[]>`
        SELECT "email", "emailVerified" FROM "users" WHERE "id" = ${found.userId} AND "deletedAt" IS NULL FOR UPDATE`;
      const token = await tx.passwordResetToken.findUnique({ where: { tokenHash } });
      const state = stateOf(token, now);
      if (state !== "valid") return { status: state };
      // The account must still have the address the link was sent to.
      if (!user || !token || user.email !== token.email) return { status: "invalid" };

      await tx.passwordResetToken.update({ where: { id: token.id }, data: { usedAt: now } });
      if (!user.emailVerified) {
        await markEmailVerified(tx, token.userId, token.email, now);
        await tx.emailVerificationToken.deleteMany({ where: { userId: token.userId, usedAt: null } });
      }
      await tx.refreshToken.updateMany({ where: { userId: token.userId, revokedAt: null }, data: { revokedAt: now } });
      const updated = await tx.user.update({ where: { id: token.userId }, data: { passwordHash }, select: { id: true, role: true } });
      return { status: "reset", userId: updated.id, role: updated.role, emailVerifiedNow: !user.emailVerified };
    });
  },
};
