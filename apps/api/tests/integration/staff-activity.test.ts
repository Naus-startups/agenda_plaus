import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { env } from "../../src/config/env";
import { resetRateLimits } from "../../src/shared/middleware/rateLimit";
import { zonedDateKey } from "../../src/shared/utils/timezone";
import { app, auth, createAppointment, createBusinessFixture, PASSWORD, prisma, resetDatabase, type BusinessFixture } from "./helpers";

// O que o dono vê dos operadores de caixa: quem recebeu cada pagamento, quando entraram e o que
// fizeram. As senhas nunca saem da API.

const API = "/api/v1";
const today = () => zonedDateKey(new Date(), env.APP_TIMEZONE);
const dayFromToday = (days: number) => zonedDateKey(new Date(Date.now() + days * 86_400_000), env.APP_TIMEZONE);

let fx: BusinessFixture;

beforeEach(async () => {
  await resetDatabase();
  resetRateLimits();
  fx = await createBusinessFixture("A");
});
afterAll(() => prisma.$disconnect());

const get = (path: string, token: string, query: Record<string, string> = {}) =>
  request(app).get(`${API}/staff-activity${path}`).query({ businessId: fx.business.id, from: today(), to: today(), ...query }).set(auth(token));
const login = async () => (await request(app).post(`${API}/auth/login`).send({ email: fx.employee.user.email, password: PASSWORD })).body.data.accessToken as string;
const receive = (token: string, appointmentId: string, method = "CASH") => request(app).post(`${API}/payments/receive`).set(auth(token)).send({ appointmentId, method });
const confirmedNow = () => createAppointment(fx, { status: "CONFIRMED", scheduledAt: new Date(), walkIn: true });
const operator = async () => (await get("/summary", fx.owner.token)).body.data[0];
const entries = async (query = {}) => (await get("", fx.owner.token, query)).body.data.entries as { type: string; userName: string; details: string | null; amount: number | null; appointment: { clientName: string } | null }[];

describe("atividade dos operadores de caixa", () => {
  it("soma só o que o operador recebeu, e não o que o dono recebeu nem o que foi reembolsado", async () => {
    const token = await login();
    expect((await receive(token, (await confirmedNow()).id)).status).toBe(201);
    const refunded = await receive(token, (await confirmedNow()).id, "CARD");
    expect((await receive(fx.owner.token, (await confirmedNow()).id)).status).toBe(201);

    expect(await operator()).toMatchObject({ revenue: 10000, payments: 2, revenueByMethod: { CASH: 5000, CARD: 5000 }, logins: 1, actions: 2 });

    await request(app).patch(`${API}/payments/${refunded.body.data.id}/refund`).set(auth(fx.owner.token));
    expect(await operator()).toMatchObject({ revenue: 5000, payments: 1 });

    const paid = (await entries()).filter((entry) => entry.type === "PAYMENT_RECEIVED");
    expect(paid).toHaveLength(2);
    expect(paid[0]).toMatchObject({ amount: 5000, userName: "Funcionário A", appointment: { clientName: "Presencial A" } });
  });

  it("regista entradas, saídas e o que foi feito, pela ordem em que aconteceu; o dono e as falhas não ficam", async () => {
    const token = await login();
    await request(app).post(`${API}/auth/login`).send({ email: fx.owner.user.email, password: PASSWORD });
    const pending = await createAppointment(fx);
    await request(app).patch(`${API}/appointments/${pending.id}/confirm`).set(auth(token));
    expect((await request(app).patch(`${API}/appointments/${pending.id}/confirm`).set(auth(token))).status).toBe(409);
    await request(app).patch(`${API}/appointments/${pending.id}/reschedule`).set(auth(token)).send({ scheduledAt: new Date(Date.now() + 48 * 3_600_000).toISOString() });
    await request(app).patch(`${API}/appointments/${pending.id}/cancel`).set(auth(token));
    await request(app).post(`${API}/clients/walk-in`).set(auth(token)).send({ businessId: fx.business.id, name: "Maria Nova", phone: "923111222" });
    await request(app).patch(`${API}/users/me`).set(auth(token)).send({ name: "Novo Nome" });
    await request(app).post(`${API}/auth/logout`).set(auth(token)).send({});

    const list = await entries();
    expect(list.map((entry) => entry.type)).toEqual([
      "LOGOUT", "PROFILE_UPDATED", "CLIENT_CREATED", "APPOINTMENT_CANCELLED", "APPOINTMENT_RESCHEDULED", "APPOINTMENT_CONFIRMED", "LOGIN",
    ]);
    expect(list[1].details).toContain("Funcionário A → Novo Nome");
    expect(list[2].details).toBe("Maria Nova");
    expect(await operator()).toMatchObject({ lastLoginAt: expect.any(String) });
  });

  it("mostra quando a senha mudou e por quem, mas nunca a senha", async () => {
    const token = await login();
    const newPassword = "OutraSenha456!";
    const changed = await request(app).post(`${API}/users/me/password`).set(auth(token)).send({ currentPassword: PASSWORD, newPassword });
    expect(changed.status).toBe(200);
    expect((await operator()).passwordChange).toEqual({ at: expect.any(String), byOwner: false });
    // A troca de sessão que se segue não é uma entrada.
    expect((await operator()).logins).toBe(1);

    const reset = await request(app).post(`${API}/professionals/${fx.professional.id}/reset-password`).set(auth(fx.owner.token));
    expect((await operator()).passwordChange.byOwner).toBe(true);

    const everything = JSON.stringify([await operator(), await entries(), await prisma.staffActivity.findMany()]);
    for (const secret of [newPassword, PASSWORD, reset.body.data.temporaryPassword, "passwordHash"]) expect(everything).not.toContain(secret);
  });

  it("só o dono deste espaço tem acesso", async () => {
    const other = await createBusinessFixture("B");
    for (const path of ["", "/summary"]) {
      expect((await get(path, fx.employee.token)).status).toBe(403);
      expect((await get(path, fx.customer.token)).status).toBe(403);
      expect((await get(path, other.owner.token)).status).toBe(403);
      expect((await request(app).get(`${API}/staff-activity${path}`)).status).toBe(401);
    }
  });

  it("respeita o período, filtra por operador e pagina sem repetir", async () => {
    await prisma.staffActivity.createMany({
      data: Array.from({ length: 60 }, () => ({ businessId: fx.business.id, userId: fx.employee.user.id, type: "LOGIN" })),
    });
    const first = (await get("", fx.owner.token)).body.data;
    const second = (await get("", fx.owner.token, { cursor: first.nextCursor })).body.data;
    expect([first.entries.length, second.entries.length, second.nextCursor]).toEqual([50, 10, null]);
    expect(new Set([...first.entries, ...second.entries].map((entry: { id: string }) => entry.id)).size).toBe(60);

    expect(await entries({ userId: fx.owner.user.id })).toHaveLength(0);
    expect(await entries({ from: dayFromToday(-3), to: dayFromToday(-1) })).toHaveLength(0);
    expect((await get("", fx.owner.token, { from: today(), to: dayFromToday(-1) })).status).toBe(400);
    expect((await get("", fx.owner.token, { from: "ontem" })).status).toBe(400);
  });

  it("quem saiu da equipa continua visível no período em que trabalhou; quem não tem login não aparece", async () => {
    await login();
    await prisma.professional.delete({ where: { id: fx.professional.id } });
    expect(await operator()).toMatchObject({ professionalId: null, active: false, logins: 1 });

    await prisma.professional.create({ data: { businessId: fx.business.id, userId: fx.employee.user.id } });
    await prisma.staffActivity.deleteMany();
    await prisma.user.update({ where: { id: fx.employee.user.id }, data: { loginEnabled: false } });
    expect((await get("/summary", fx.owner.token)).body.data).toEqual([]);
  });
});
