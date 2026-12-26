import { randomBytes } from "node:crypto";
import type { ProfessionalAccountDTO, ProfessionalBlockDTO, ProfessionalDTO } from "@slotix/types";
import { authRepository } from "../auth/auth.repository";
import { AppError, ConflictError, NotFoundError, ValidationError } from "../../shared/errors";
import { assertBusinessOwner, getBusinessOrThrow } from "../businesses";
import { usersRepository } from "../users";
import { professionalsRepository } from "./professionals.repository";
import type { CreateBlockInput, CreateProfessionalInput, InviteProfessionalInput, UpdateProfessionalInput } from "./professionals.schema";
import { normalizeEmail } from "../../shared/utils/email";
import { hashPassword } from "../../shared/utils/password";
import { zonedDateKey, zonedDayStart } from "../../shared/utils/timezone";
import { env } from "../../config/env";
import { recordStaffActivity } from "../../shared/staffActivity";
import { shortDateTime } from "../../shared/utils/timezone";
import { endAllSessions } from "../auth/auth.service";
import { verificationService } from "../auth/verification.service";

// Base64url, no padding — short enough to read out loud, long enough to not be guessable
// as a one-time credential the owner relays manually (chat, in person) to a new hire.
function generateTemporaryPassword(): string {
  return randomBytes(9).toString("base64url");
}

function toProfessionalDTO(professional: {
  id: string;
  businessId: string;
  userId: string;
  bio: string | null;
  specialty: string | null;
  imageUrl: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
  user: { name: string };
  appointments: { review: { rating: number } | null }[];
}): ProfessionalDTO {
  const ratings = professional.appointments.map((a) => a.review?.rating).filter((rating): rating is number => rating !== undefined && rating !== null);
  const ratingAvg = ratings.length > 0 ? Math.round((ratings.reduce((sum, r) => sum + r, 0) / ratings.length) * 10) / 10 : null;

  return {
    id: professional.id,
    businessId: professional.businessId,
    userId: professional.userId,
    name: professional.user.name,
    bio: professional.bio,
    specialty: professional.specialty,
    imageUrl: professional.imageUrl,
    ratingAvg,
    ratingCount: ratings.length,
    active: professional.active,
    createdAt: professional.createdAt.toISOString(),
    updatedAt: professional.updatedAt.toISOString(),
  };
}

export async function getProfessionalOrThrow(id: string) {
  const professional = await professionalsRepository.findById(id);
  if (!professional) throw new NotFoundError("Profissional não encontrado.", "PROFESSIONAL_NOT_FOUND");
  return professional;
}

function toBlockDTO(block: { id: string; professionalId: string; startAt: Date; endAt: Date; reason: string | null }): ProfessionalBlockDTO {
  return {
    id: block.id,
    professionalId: block.professionalId,
    startAt: block.startAt.toISOString(),
    endAt: block.endAt.toISOString(),
    reason: block.reason,
  };
}

const blockPeriod = (block: { startAt: Date; endAt: Date }) => `${shortDateTime(block.startAt, env.APP_TIMEZONE)} – ${shortDateTime(block.endAt, env.APP_TIMEZONE)}`;

async function assertCanManageBlocks(professional: { businessId: string; userId: string }, requesterId: string): Promise<void> {
  if (professional.userId === requesterId) return;

  const business = await getBusinessOrThrow(professional.businessId);
  assertBusinessOwner(business, requesterId);
}

export const professionalsService = {
  async create(_requesterId: string, input: CreateProfessionalInput): Promise<ProfessionalDTO> {
    // Admin-only route (see professionals.routes.ts): the business only has to exist.
    await getBusinessOrThrow(input.businessId);

    const user = await usersRepository.findById(input.userId);
    if (!user) throw new NotFoundError("Utilizador não encontrado.", "USER_NOT_FOUND");
    if (user.role !== "EMPLOYEE") {
      throw new ValidationError("O utilizador tem de ter o papel EMPLOYEE.", "USER_NOT_EMPLOYEE");
    }

    const existing = await professionalsRepository.findByUserId(input.userId);
    if (existing) throw new ConflictError("Este utilizador já é profissional noutro negócio.", "PROFESSIONAL_ALREADY_LINKED");

    const professional = await professionalsRepository.create(input);
    return toProfessionalDTO(professional);
  },

  // Creates the login (User, role EMPLOYEE) and the Professional together — unlike
  // `create`, which links an *existing* user. The plaintext temporary password is
  // returned exactly once, here, for the owner to relay to the new hire; it is never
  // recoverable afterwards (only its hash is stored). It doesn't work until the employee
  // types the code sent to their own inbox: the owner can't confirm the address for them.
  // Only a cashier signs in: for anyone else there is no password to hand over (null).
  async invite(ownerId: string, input: InviteProfessionalInput): Promise<{ professional: ProfessionalDTO; temporaryPassword: string | null; emailVerified: false; emailSent: boolean }> {
    const business = await getBusinessOrThrow(input.businessId);
    assertBusinessOwner(business, ownerId);

    if (await authRepository.isEmailTaken(input.email)) throw new ConflictError("Este email já está registado.", "EMAIL_ALREADY_REGISTERED");

    const temporaryPassword = generateTemporaryPassword();
    // Without access, the stored hash is of a random value that is thrown away.
    const passwordHash = await hashPassword(input.cashier ? temporaryPassword : randomBytes(32).toString("hex"));

    const professional = await professionalsRepository.createWithNewUser({
      businessId: input.businessId,
      name: input.name,
      email: normalizeEmail(input.email),
      passwordHash,
      phone: input.phone,
      specialty: input.specialty,
      imageUrl: input.imageUrl,
      loginEnabled: input.cashier,
    });

    const sent = input.sendVerification ? await verificationService.send(professional.userId, "employee", { businessName: business.name }) : null;
    return { professional: toProfessionalDTO(professional), temporaryPassword: input.cashier ? temporaryPassword : null, emailVerified: false, emailSent: sent === "sent" };
  },

  // The login side of the team (address and whether it is confirmed), for the owner only: the
  // professionals' own DTO is public and carries no contact details.
  async listAccounts(businessId: string, ownerId: string): Promise<ProfessionalAccountDTO[]> {
    assertBusinessOwner(await getBusinessOrThrow(businessId), ownerId);
    const professionals = await professionalsRepository.findByBusiness(businessId);
    return professionals.map(({ id, user }) => ({ professionalId: id, email: user.email, phone: user.phone, emailVerified: user.emailVerified, cashier: user.loginEnabled }));
  },

  // Sends a new code to the employee's inbox. It never says what the code is.
  async resendVerification(id: string, ownerId: string): Promise<{ emailVerified: boolean; sent: boolean }> {
    const professional = await getProfessionalOrThrow(id);
    const business = await getBusinessOrThrow(professional.businessId);
    assertBusinessOwner(business, ownerId);

    const result = await verificationService.send(professional.userId, "employee", { businessName: business.name });
    if (result === "cooldown") throw new AppError("VERIFICATION_RECENTLY_SENT", "O e-mail acabou de ser enviado. Espere um minuto antes de pedir outro.", 429);
    if (result === "limited") throw new AppError("VERIFICATION_SEND_LIMIT", "Já foram pedidos demasiados códigos. Tente novamente mais tarde.", 429);
    if (result === "failed") throw new AppError("EMAIL_SEND_FAILED", "Não foi possível enviar o e-mail agora. Tente novamente daqui a pouco.", 502);
    return { emailVerified: result === "verified", sent: result === "sent" };
  },

  // Passwords are stored only as a hash, so the owner can never be shown the one an
  // employee is using. What they can do is replace it: a new temporary password is
  // generated and returned once, and the employee is signed out everywhere.
  async resetPassword(id: string, ownerId: string): Promise<{ temporaryPassword: string }> {
    const professional = await getProfessionalOrThrow(id);
    const business = await getBusinessOrThrow(professional.businessId);
    assertBusinessOwner(business, ownerId);
    if (!professional.user.loginEnabled) throw new ConflictError("Só os operadores de caixa têm palavra-passe.", "LOGIN_NOT_ALLOWED");

    const temporaryPassword = generateTemporaryPassword();
    await usersRepository.updatePasswordHash(professional.userId, await hashPassword(temporaryPassword));
    await endAllSessions(professional.userId);
    await recordStaffActivity(professional.userId, "PASSWORD_SET_BY_OWNER");

    return { temporaryPassword };
  },

  // The caller's own professional profile — how an EMPLOYEE resolves "which business
  // and professional record am I", the same role /api/profile played in the old dashboard.
  async getMine(userId: string): Promise<ProfessionalDTO> {
    const professional = await professionalsRepository.findByUserId(userId);
    if (!professional) throw new NotFoundError("Não tem um perfil de profissional associado.", "PROFESSIONAL_PROFILE_NOT_FOUND");

    return this.getById(professional.id);
  },

  async listByBusiness(businessId: string): Promise<ProfessionalDTO[]> {
    const professionals = await professionalsRepository.findByBusiness(businessId);
    return professionals.map(toProfessionalDTO);
  },

  async getById(id: string): Promise<ProfessionalDTO> {
    const professional = await getProfessionalOrThrow(id);
    return toProfessionalDTO(professional);
  },

  async update(id: string, ownerId: string, input: UpdateProfessionalInput): Promise<ProfessionalDTO> {
    const professional = await getProfessionalOrThrow(id);
    const business = await getBusinessOrThrow(professional.businessId);
    assertBusinessOwner(business, ownerId);

    const updated = await professionalsRepository.update(id, input);
    return toProfessionalDTO(updated);
  },

  async remove(id: string, ownerId: string): Promise<void> {
    const professional = await getProfessionalOrThrow(id);
    const business = await getBusinessOrThrow(professional.businessId);
    assertBusinessOwner(business, ownerId);

    await professionalsRepository.delete(id);
  },

  async addBlock(professionalId: string, requesterId: string, input: CreateBlockInput): Promise<ProfessionalBlockDTO> {
    const professional = await getProfessionalOrThrow(professionalId);
    await assertCanManageBlocks(professional, requesterId);

    const block = await professionalsRepository.createBlock({
      professionalId,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
      reason: input.reason,
    });
    await recordStaffActivity(requesterId, "BLOCK_CREATED", { details: blockPeriod(block) });
    return toBlockDTO(block);
  },

  async listBlocks(professionalId: string, requesterId: string): Promise<ProfessionalBlockDTO[]> {
    const professional = await getProfessionalOrThrow(professionalId);
    await assertCanManageBlocks(professional, requesterId);

    const blocks = await professionalsRepository.findBlocksByProfessional(professionalId);
    return blocks.map(toBlockDTO);
  },

  // "Hoje não veio": ausente desde agora até ao fim do dia (no fuso da app). Fica como um
  // bloqueio, por isso a agenda deixa logo de oferecer horários com este profissional hoje.
  async markAbsentToday(professionalId: string, requesterId: string, reason?: string, now: Date = new Date()): Promise<ProfessionalBlockDTO> {
    const professional = await getProfessionalOrThrow(professionalId);
    await assertCanManageBlocks(professional, requesterId);

    const dayEnd = new Date(zonedDayStart(zonedDateKey(now, env.APP_TIMEZONE), env.APP_TIMEZONE).getTime() + 24 * 60 * 60_000);
    const current = await professionalsRepository.findBlocksInRange(professionalId, now, new Date(now.getTime() + 1));
    const already = current.find((block) => block.endAt >= dayEnd);
    if (already) return toBlockDTO(already);

    const block = await professionalsRepository.createBlock({ professionalId, startAt: now, endAt: dayEnd, reason: reason ?? "Ausente hoje" });
    await recordStaffActivity(requesterId, "ABSENCE_STARTED", { details: reason });
    return toBlockDTO(block);
  },

  // Voltou (ou chegou): a ausência em curso termina agora. O que já passou fica no histórico.
  async markPresent(professionalId: string, requesterId: string, now: Date = new Date()): Promise<{ ended: number }> {
    const professional = await getProfessionalOrThrow(professionalId);
    await assertCanManageBlocks(professional, requesterId);

    const current = await professionalsRepository.findBlocksInRange(professionalId, now, new Date(now.getTime() + 1));
    for (const block of current) {
      if (block.startAt < now) await professionalsRepository.updateBlockEnd(block.id, now);
      else await professionalsRepository.deleteBlock(block.id);
    }
    if (current.length > 0) await recordStaffActivity(requesterId, "ABSENCE_ENDED");
    return { ended: current.length };
  },

  async removeBlock(professionalId: string, blockId: string, requesterId: string): Promise<void> {
    const professional = await getProfessionalOrThrow(professionalId);
    await assertCanManageBlocks(professional, requesterId);

    const block = await professionalsRepository.findBlockById(blockId);
    if (!block || block.professionalId !== professionalId) {
      throw new NotFoundError("Bloqueio não encontrado.", "BLOCK_NOT_FOUND");
    }

    await professionalsRepository.deleteBlock(blockId);
    await recordStaffActivity(requesterId, "BLOCK_REMOVED", { details: blockPeriod(block) });
  },
};
