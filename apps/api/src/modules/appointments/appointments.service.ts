import type { Prisma } from "@prisma/client";
import type { AppointmentDTO } from "@slotix/types";
import type { CreateAppointmentInput, RescheduleAppointmentInput } from "@slotix/validation";
import type { CreateWalkInAppointmentInput } from "./appointments.schema";
import { AuthorizationError, ConflictError, NotFoundError, ValidationError } from "../../shared/errors";
import { domainEvents, type AppointmentChange } from "../../shared/events/domainEvents";
import { isFreeOfConflicts, isSlotAvailable, resolveDayHours, type TimeWindow } from "../../shared/utils/scheduling";
import { shortDateTime, weekdayOf, zonedDateKey } from "../../shared/utils/timezone";
import { env } from "../../config/env";
import { businessesRepository, getBusinessOrThrow } from "../businesses";
import { getServiceOrThrow } from "../services";
import { getProfessionalOrThrow, professionalsRepository } from "../professionals";
import { getMemberClientOrThrow, getWalkInClientOrThrow } from "../clients";
import { assertStaffOfBusiness } from "../../shared/authz";
import { recordStaffActivity } from "../../shared/staffActivity";
import { appointmentsRepository } from "./appointments.repository";
import { paymentsRepository } from "../payments/payments.repository";
import { assertDiscountsValidAt, priceBooking, recordBookingDiscounts, releaseForAppointment } from "../loyalty";

type RequesterRole = "CUSTOMER" | "OWNER" | "EMPLOYEE" | "ADMIN";

const OPEN_STATUSES = new Set(["PENDING", "CONFIRMED"]);

function toAppointmentDTO(appointment: {
  id: string;
  businessId: string;
  clientId: string | null;
  walkInClientId: string | null;
  serviceId: string;
  professionalId: string;
  scheduledAt: Date;
  price: { toNumber(): number };
  originalPrice: { toNumber(): number } | null;
  discountTotal: { toNumber(): number };
  status: AppointmentDTO["status"];
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}): AppointmentDTO {
  return {
    id: appointment.id,
    businessId: appointment.businessId,
    clientId: appointment.clientId,
    walkInClientId: appointment.walkInClientId,
    serviceId: appointment.serviceId,
    professionalId: appointment.professionalId,
    scheduledAt: appointment.scheduledAt.toISOString(),
    price: appointment.price.toNumber(),
    originalPrice: (appointment.originalPrice ?? appointment.price).toNumber(),
    discountTotal: appointment.discountTotal.toNumber(),
    status: appointment.status,
    notes: appointment.notes,
    createdAt: appointment.createdAt.toISOString(),
    updatedAt: appointment.updatedAt.toISOString(),
  };
}

// Checks business hours + professional time-off blocks + existing bookings together —
// the same three ingredients `availability`'s slot computation uses (see
// shared/utils/scheduling.ts), so a slot this accepts is exactly one `/availability`
// would have listed as free. Must run inside `withProfessionalLock` (passing its `db`)
// so the check and the following write are atomic per professional.
async function assertSlotAvailable(
  db: Prisma.TransactionClient,
  businessId: string,
  professionalId: string,
  scheduledAt: Date,
  durationMinutes: number,
  excludeId?: string,
) {
  const start = scheduledAt;
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  // 24h lookback safely covers any realistically-sized service duration ending after `start`.
  const windowStart = new Date(start.getTime() - 24 * 60 * 60_000);

  // All on `db`: a query on the global pool here would wait for a free connection while
  // every other booking for this professional holds one, blocked on the lock above.
  const [allHours, existingAppointments, blocks] = await Promise.all([
    businessesRepository.findHours(businessId, db),
    appointmentsRepository.findActiveInWindow(professionalId, windowStart, end, excludeId, db),
    professionalsRepository.findBlocksInRange(professionalId, windowStart, end, db),
  ]);

  const slot = { start, end };
  const booked: TimeWindow[] = existingAppointments.map((a) => ({
    start: a.scheduledAt,
    end: new Date(a.scheduledAt.getTime() + a.durationMinutes * 60_000),
  }));

  if (!isFreeOfConflicts(slot, booked)) {
    throw new ConflictError("Este profissional já tem um agendamento neste horário. Escolha outro horário ou profissional.", "PROFESSIONAL_ALREADY_BOOKED");
  }

  const dayHours = resolveDayHours(allHours, weekdayOf(zonedDateKey(start, env.APP_TIMEZONE)));
  const busy: TimeWindow[] = blocks.map((b) => ({ start: b.startAt, end: b.endAt }));

  if (!isSlotAvailable(slot, dayHours, busy, env.APP_TIMEZONE)) {
    throw new ConflictError("Este horário não está disponível.", "APPOINTMENT_NOT_AVAILABLE");
  }
}

function announce(appointment: AppointmentDTO, change: AppointmentChange): AppointmentDTO {
  domainEvents.emitEvent("AppointmentChanged", { appointment, change });
  return appointment;
}

// For changes made outside this module (a payment received completes the appointment):
// tells the live views (dashboard agenda/home, the client's app) right away.
export async function announceAppointmentChange(id: string, change: AppointmentChange): Promise<void> {
  const appointment = await appointmentsRepository.findById(id);
  if (appointment) announce(toAppointmentDTO(appointment), change);
}

export async function getAppointmentOrThrow(id: string) {
  const appointment = await appointmentsRepository.findById(id);
  if (!appointment) throw new NotFoundError("Agendamento não encontrado.", "APPOINTMENT_NOT_FOUND");
  return appointment;
}

// Shared with `availability` (which needs the exact same "is this a legal booking
// target" checks to know whose calendar to compute slots from) so the two modules can't
// silently drift — `availability` importing this makes `appointments` the one-directional
// dependency owner, avoiding a cycle.
export async function validateBookingContext(businessId: string, serviceId: string, professionalId: string) {
  await getBusinessOrThrow(businessId);

  const service = await getServiceOrThrow(serviceId);
  if (service.businessId !== businessId) {
    throw new ValidationError("O serviço não pertence a este negócio.", "SERVICE_BUSINESS_MISMATCH");
  }
  if (!service.active) {
    throw new ValidationError("Este serviço não está disponível.", "SERVICE_INACTIVE");
  }

  const professional = await getProfessionalOrThrow(professionalId);
  if (professional.businessId !== businessId) {
    throw new ValidationError("O profissional não pertence a este negócio.", "PROFESSIONAL_BUSINESS_MISMATCH");
  }
  if (!professional.active) {
    throw new ValidationError("Este profissional não está disponível.", "PROFESSIONAL_INACTIVE");
  }

  return { service, professional };
}

async function assertCanManage(appointment: { businessId: string; clientId: string | null }, requesterId: string, requesterRole: RequesterRole) {
  if (requesterRole === "ADMIN") return;
  if (requesterRole === "CUSTOMER" && appointment.clientId === requesterId) return;

  // The business side: its owner, or an EMPLOYEE who works there.
  if (requesterRole === "OWNER" || requesterRole === "EMPLOYEE") {
    await assertStaffOfBusiness(appointment.businessId, requesterId);
    return;
  }

  throw new AuthorizationError();
}

export const appointmentsService = {
  async create(clientId: string, input: CreateAppointmentInput): Promise<AppointmentDTO> {
    const { service } = await validateBookingContext(input.businessId, input.serviceId, input.professionalId);

    const scheduledAt = new Date(input.scheduledAt);
    if (scheduledAt.getTime() <= Date.now()) {
      throw new ValidationError("A data do agendamento tem de ser no futuro.", "APPOINTMENT_IN_PAST");
    }

    const party = { userId: clientId, walkInClientId: null };
    const appointment = await appointmentsRepository.withProfessionalLock(input.professionalId, async (db) => {
      await assertSlotAvailable(db, input.businessId, input.professionalId, scheduledAt, service.duration);

      // The price is worked out here, with the promotions and the member locked: promotions,
      // membership and the reward the client chose. Nothing the app sends sets it.
      const pricing = await priceBooking(db, {
        businessId: input.businessId,
        service,
        scheduledAt,
        party,
        selfBooking: true,
        memberRewardId: input.memberRewardId,
        pointsRewardId: input.pointsRewardId,
        lock: true,
      });
      if (input.expectedPrice !== undefined && Math.abs(input.expectedPrice - pricing.result.finalPrice) > 0.009) {
        throw new ConflictError("O preço mudou entretanto (por exemplo, uma promoção esgotou). Veja o novo preço e confirme outra vez.", "APPOINTMENT_PRICE_CHANGED");
      }

      const created = await appointmentsRepository.create(
        {
          businessId: input.businessId,
          clientId,
          serviceId: input.serviceId,
          professionalId: input.professionalId,
          scheduledAt,
          durationMinutes: service.duration,
          price: pricing.result.finalPrice,
          originalPrice: pricing.result.originalPrice,
          discountTotal: pricing.result.discountTotal,
          notes: input.notes,
        },
        db,
      );
      await recordBookingDiscounts(db, created.id, pricing, party);
      return created;
    });

    domainEvents.emitEvent("AppointmentCreated", toAppointmentDTO(appointment));
    return announce(toAppointmentDTO(appointment), "created");
  },

  // Booked by the business (OWNER/EMPLOYEE) on behalf of one of its clients: someone
  // registered by hand (walkInClientId) or an app user who is a client of the space
  // (clientId) — otherwise identical to `create`, including slot-availability and
  // future-date checks.
  async createForWalkIn(requesterId: string, input: CreateWalkInAppointmentInput): Promise<AppointmentDTO> {
    await assertStaffOfBusiness(input.businessId, requesterId);
    // The client must be one of this business's own: staff of one space can't book (and
    // so link, and later read in its financials) another space's client, nor any app user
    // who never chose to be a client here.
    if (input.clientId) {
      await getMemberClientOrThrow(input.businessId, input.clientId);
    } else {
      const walkIn = await getWalkInClientOrThrow(input.walkInClientId!);
      if (walkIn.businessId !== input.businessId) {
        throw new NotFoundError("Cliente não encontrado.", "WALK_IN_CLIENT_NOT_FOUND");
      }
    }

    const { service } = await validateBookingContext(input.businessId, input.serviceId, input.professionalId);

    const scheduledAt = new Date(input.scheduledAt);
    if (scheduledAt.getTime() <= Date.now()) {
      throw new ValidationError("A data do agendamento tem de ser no futuro.", "APPOINTMENT_IN_PAST");
    }

    const party = { userId: input.clientId ?? null, walkInClientId: input.clientId ? null : (input.walkInClientId ?? null) };
    const appointment = await appointmentsRepository.withProfessionalLock(input.professionalId, async (db) => {
      await assertSlotAvailable(db, input.businessId, input.professionalId, scheduledAt, service.duration);

      // Booked by the space: its promotions (and member prices, for an app client who is a
      // member) apply the same way; only the client can choose to spend a reward.
      const pricing = await priceBooking(db, { businessId: input.businessId, service, scheduledAt, party, selfBooking: false, lock: true });

      const created = await appointmentsRepository.create(
        {
          businessId: input.businessId,
          ...(input.clientId ? { clientId: input.clientId } : { walkInClientId: input.walkInClientId }),
          serviceId: input.serviceId,
          professionalId: input.professionalId,
          scheduledAt,
          durationMinutes: service.duration,
          price: pricing.result.finalPrice,
          originalPrice: pricing.result.originalPrice,
          discountTotal: pricing.result.discountTotal,
          notes: input.notes,
        },
        db,
      );
      await recordBookingDiscounts(db, created.id, pricing, party);
      return created;
    });

    await recordStaffActivity(requesterId, "APPOINTMENT_CREATED", { appointmentId: appointment.id });
    if (input.clientId) domainEvents.emitEvent("AppointmentBookedForClient", toAppointmentDTO(appointment));
    return announce(toAppointmentDTO(appointment), "created");
  },

  async listMineAsClient(clientId: string): Promise<AppointmentDTO[]> {
    const appointments = await appointmentsRepository.findByClient(clientId);
    return appointments.map(toAppointmentDTO);
  },

  async listByBusiness(businessId: string, requesterId: string): Promise<AppointmentDTO[]> {
    await assertStaffOfBusiness(businessId, requesterId);

    const appointments = await appointmentsRepository.findByBusiness(businessId);
    return appointments.map(toAppointmentDTO);
  },

  async getById(id: string, requesterId: string, requesterRole: RequesterRole): Promise<AppointmentDTO> {
    const appointment = await getAppointmentOrThrow(id);
    await assertCanManage(appointment, requesterId, requesterRole);
    return toAppointmentDTO(appointment);
  },

  async cancel(id: string, requesterId: string, requesterRole: RequesterRole): Promise<AppointmentDTO> {
    const appointment = await getAppointmentOrThrow(id);
    await assertCanManage(appointment, requesterId, requesterRole);

    if (!OPEN_STATUSES.has(appointment.status)) {
      throw new ConflictError("Este agendamento já não pode ser cancelado.", "APPOINTMENT_NOT_CANCELLABLE");
    }

    // Promotional slots and rewards go back and points spent are returned, in the same
    // transaction as the status change.
    const updated = await appointmentsRepository.transaction(async (db) => {
      const cancelled = await appointmentsRepository.updateIfStatus(id, ["PENDING", "CONFIRMED"], { status: "CANCELLED" }, db);
      if (cancelled) {
        await releaseForAppointment(id, db);
        await paymentsRepository.failPendingForAppointment(id, db);
      }
      return cancelled;
    });
    if (!updated) throw new ConflictError("Este agendamento já não pode ser cancelado.", "APPOINTMENT_NOT_CANCELLABLE");
    domainEvents.emitEvent("AppointmentCancelled", { ...toAppointmentDTO(updated), byClient: requesterRole === "CUSTOMER" });
    await recordStaffActivity(requesterId, "APPOINTMENT_CANCELLED", { appointmentId: id });
    return announce(toAppointmentDTO(updated), "cancelled");
  },

  async confirm(id: string, requesterId: string): Promise<AppointmentDTO> {
    const appointment = await getAppointmentOrThrow(id);
    await assertStaffOfBusiness(appointment.businessId, requesterId);

    if (appointment.status !== "PENDING") {
      throw new ConflictError("Só é possível confirmar agendamentos pendentes.", "APPOINTMENT_NOT_PENDING");
    }

    const updated = await appointmentsRepository.updateIfStatus(id, ["PENDING"], { status: "CONFIRMED" });
    if (!updated) throw new ConflictError("Só é possível confirmar agendamentos pendentes.", "APPOINTMENT_NOT_PENDING");
    domainEvents.emitEvent("AppointmentConfirmed", toAppointmentDTO(updated));
    await recordStaffActivity(requesterId, "APPOINTMENT_CONFIRMED", { appointmentId: id });
    return announce(toAppointmentDTO(updated), "confirmed");
  },

  async complete(id: string, requesterId: string): Promise<AppointmentDTO> {
    const appointment = await getAppointmentOrThrow(id);
    await assertStaffOfBusiness(appointment.businessId, requesterId);

    if (!OPEN_STATUSES.has(appointment.status)) {
      throw new ConflictError("Este agendamento não pode ser concluído.", "APPOINTMENT_NOT_COMPLETABLE");
    }

    // Regra do negócio: um agendamento só fica concluído quando é pago. Registar o
    // pagamento (payments) já o conclui sozinho; aqui só passa se já houver um pago.
    const payment = await paymentsRepository.findByAppointmentId(id);
    if (payment?.status !== "PAID") {
      throw new ConflictError("O agendamento só fica concluído depois de o pagamento ser registado.", "APPOINTMENT_NOT_PAID");
    }

    const updated = await appointmentsRepository.updateIfStatus(id, ["PENDING", "CONFIRMED"], { status: "COMPLETED" });
    if (!updated) throw new ConflictError("Este agendamento não pode ser concluído.", "APPOINTMENT_NOT_COMPLETABLE");
    await recordStaffActivity(requesterId, "APPOINTMENT_COMPLETED", { appointmentId: id });
    return announce(toAppointmentDTO(updated), "completed");
  },

  async markNoShow(id: string, requesterId: string): Promise<AppointmentDTO> {
    const appointment = await getAppointmentOrThrow(id);
    await assertStaffOfBusiness(appointment.businessId, requesterId);

    if (!OPEN_STATUSES.has(appointment.status)) {
      throw new ConflictError("Este agendamento não pode ser marcado como falta.", "APPOINTMENT_NOT_NO_SHOWABLE");
    }

    const updated = await appointmentsRepository.transaction(async (db) => {
      const missed = await appointmentsRepository.updateIfStatus(id, ["PENDING", "CONFIRMED"], { status: "NO_SHOW" }, db);
      if (missed) {
        await releaseForAppointment(id, db);
        await paymentsRepository.failPendingForAppointment(id, db);
      }
      return missed;
    });
    if (!updated) throw new ConflictError("Este agendamento não pode ser marcado como falta.", "APPOINTMENT_NOT_NO_SHOWABLE");
    await recordStaffActivity(requesterId, "APPOINTMENT_NO_SHOW", { appointmentId: id });
    return announce(toAppointmentDTO(updated), "no_show");
  },

  async reschedule(id: string, requesterId: string, requesterRole: RequesterRole, input: RescheduleAppointmentInput): Promise<AppointmentDTO> {
    const appointment = await getAppointmentOrThrow(id);
    await assertCanManage(appointment, requesterId, requesterRole);

    if (!OPEN_STATUSES.has(appointment.status)) {
      throw new ConflictError("Este agendamento não pode ser reagendado.", "APPOINTMENT_NOT_RESCHEDULABLE");
    }

    const scheduledAt = new Date(input.scheduledAt);
    if (scheduledAt.getTime() <= Date.now()) {
      throw new ValidationError("A data do agendamento tem de ser no futuro.", "APPOINTMENT_IN_PAST");
    }

    // A promotion it was booked with must still hold at the new time (weekday, hours, period).
    await assertDiscountsValidAt(id, scheduledAt);

    const updated = await appointmentsRepository.withProfessionalLock(appointment.professionalId, async (db) => {
      await assertSlotAvailable(db, appointment.businessId, appointment.professionalId, scheduledAt, appointment.durationMinutes, id);
      const rescheduled = await appointmentsRepository.updateIfStatus(id, ["PENDING", "CONFIRMED"], { scheduledAt }, db);
      if (!rescheduled) throw new ConflictError("Este agendamento não pode ser reagendado.", "APPOINTMENT_NOT_RESCHEDULABLE");
      return rescheduled;
    });
    await recordStaffActivity(requesterId, "APPOINTMENT_RESCHEDULED", { appointmentId: id, details: `Era ${shortDateTime(appointment.scheduledAt, env.APP_TIMEZONE)}` });
    return announce(toAppointmentDTO(updated), "rescheduled");
  },
};
