import { createHash } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../../src/config/env";
import { resetRateLimits } from "../../src/shared/middleware/rateLimit";
import { captureSecurityLog } from "../../src/shared/securityLog";
import { app, auth, createBusinessFixture, createUser, PASSWORD, prisma, resetDatabase } from "./helpers";

// "Esqueci a palavra-passe": o Resend é substituído por um mock que guarda o que lhe foi
// pedido; o resto é o código real.

const API = "/api/v1";
const EMAIL = "ana.silva@example.test";
const NEW_PASSWORD = "Outra-Chave-2026";

interface SentEmail {
  to: string[];
  subject: string;
  html: string;
  text: string;
}
let outbox: SentEmail[] = [];
let resendStatus = 200;
let securityLog: string[] = [];

beforeAll(() => {
  Object.assign(env, { RESEND_API_KEY: "re_chave_de_teste", EMAIL_FROM: "Agenda+ <teste@example.test>", APP_URL: "https://painel.example.test" });
});
afterAll(() => {
  Object.assign(env, { RESEND_API_KEY: undefined, EMAIL_FROM: undefined, APP_URL: undefined });
});

beforeEach(async () => {
  await resetDatabase();
  resetRateLimits();
  outbox = [];
  resendStatus = 200;
  securityLog = [];
  captureSecurityLog((line) => securityLog.push(line));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (resendStatus !== 200) return new Response("{}", { status: resendStatus });
      outbox.push(JSON.parse(init!.body as string));
      return new Response(JSON.stringify({ id: "email-1" }), { status: 200 });
    }),
  );
});
afterEach(() => {
  captureSecurityLog(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const post = (path: string, body: object) => request(app).post(`${API}${path}`).send(body);
const forgot = (email = EMAIL) => post("/auth/password-reset/request", { email });
const reset = (token: string, newPassword = NEW_PASSWORD) => post("/auth/password-reset/confirm", { token, newPassword });
const login = (password: string, email = EMAIL) => post("/auth/login", { email, password });
const linkToken = (email: SentEmail) => new URL(/https:\/\/painel\.example\.test\/redefinir-palavra-passe\?token=\S+/.exec(email.text)![0]).searchParams.get("token")!;
const skipCooldown = () => prisma.passwordResetToken.updateMany({ where: { usedAt: null }, data: { createdAt: new Date(Date.now() - 61_000) } });

async function requestLink(): Promise<string> {
  const before = outbox.length;
  expect((await forgot()).status).toBe(200);
  expect(outbox).toHaveLength(before + 1);
  return linkToken(outbox[before]);
}

describe("pedir o link", () => {
  it("envia o link só para o endereço da conta e guarda apenas o hash, válido 60 minutos", async () => {
    await createUser("CUSTOMER", { email: EMAIL, name: "Ana Silva" });
    const token = await requestLink();

    expect(outbox[0].to).toEqual([EMAIL]);
    expect(outbox[0].html).toContain("Olá, Ana!");
    expect(outbox[0].html).toContain("60 minutos");
    expect(token.length).toBeGreaterThanOrEqual(43);

    const row = await prisma.passwordResetToken.findFirstOrThrow();
    expect(row.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
    expect(JSON.stringify(row)).not.toContain(token);
    const minutes = (row.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(59);
    expect(minutes).toBeLessThanOrEqual(60);
    expect(securityLog.join()).not.toContain(token);
  });

  it("diz que o e-mail não está registado, e não envia nem guarda nada", async () => {
    const { user } = await createUser("CUSTOMER", { email: EMAIL });
    const unknown = await forgot("ninguem@example.test");
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("EMAIL_NOT_REGISTERED");

    await prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });
    expect((await forgot()).body.error.code).toBe("EMAIL_NOT_REGISTERED");

    expect(outbox).toHaveLength(0);
    expect(await prisma.passwordResetToken.count()).toBe(0);
  });

  it("não envia dois e-mails no mesmo minuto; depois, o link novo substitui o anterior", async () => {
    await createUser("CUSTOMER", { email: EMAIL });
    const first = await requestLink();
    const again = await forgot();
    expect(again.status).toBe(429);
    expect(again.body.error.code).toBe("RESET_RECENTLY_SENT");
    expect(outbox).toHaveLength(1);

    await skipCooldown();
    const second = await requestLink();
    expect((await reset(first)).body.error.code).toBe("RESET_TOKEN_INVALID");
    expect((await reset(second)).status).toBe(200);
  });

  it("limita os pedidos por endereço, tenha ou não conta", async () => {
    for (let i = 0; i < 5; i++) expect((await forgot("ninguem@example.test")).status).toBe(404);
    expect((await forgot(" Ninguem@Example.test ")).status).toBe(429);
  });

  it("se o Resend recusar, o link não fica guardado e pode pedir-se logo outro", async () => {
    await createUser("CUSTOMER", { email: EMAIL });
    resendStatus = 403;
    const failed = await forgot();
    expect(failed.status).toBe(502);
    expect(failed.body.error.code).toBe("EMAIL_SEND_FAILED");
    expect(await prisma.passwordResetToken.count()).toBe(0);
    resendStatus = 200;
    await requestLink();
  });
});

describe("escolher a nova palavra-passe", () => {
  it("diz se o link ainda serve sem o gastar", async () => {
    const check = (token: string) => post("/auth/password-reset/check", { token });
    await createUser("CUSTOMER", { email: EMAIL });
    const token = await requestLink();
    expect((await check(token)).body.data).toEqual({ valid: true });
    expect((await check(token)).status).toBe(200);
    expect((await check("inventado")).body.error.code).toBe("RESET_TOKEN_INVALID");
    expect((await reset(token)).status).toBe(200);
    expect((await check(token)).body.error.code).toBe("RESET_TOKEN_USED");
  });

  it("muda a palavra-passe, termina todas as sessões e não inicia nenhuma", async () => {
    const { token: access } = await createUser("CUSTOMER", { email: EMAIL });
    const refreshToken = (await login(PASSWORD)).body.data.refreshToken;
    expect((await request(app).get(`${API}/auth/me`).set(auth(access))).status).toBe(200);

    const response = await reset(await requestLink());
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ passwordReset: true, role: "CUSTOMER" });

    expect((await request(app).get(`${API}/auth/me`).set(auth(access))).status).toBe(401);
    expect((await post("/auth/refresh", { refreshToken })).status).toBe(401);
    expect((await login(PASSWORD)).status).toBe(401);
    expect((await login(NEW_PASSWORD)).status).toBe(200);
    expect(securityLog.some((line) => line.includes('"password_reset"'))).toBe(true);
  });

  it("o link só serve uma vez, mesmo com dois pedidos ao mesmo tempo", async () => {
    await createUser("CUSTOMER", { email: EMAIL });
    const token = await requestLink();
    const results = await Promise.all([reset(token), reset(token, "Mais-Uma-Chave-1")]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    expect((await reset(token)).body.error.code).toBe("RESET_TOKEN_USED");
  });

  it("recusa um link expirado, inventado, ou uma palavra-passe fraca, sem mudar nada", async () => {
    await createUser("CUSTOMER", { email: EMAIL });
    const token = await requestLink();
    expect((await reset("inventado")).body.error.code).toBe("RESET_TOKEN_INVALID");
    expect((await reset(token, "curta")).status).toBe(400);
    expect((await reset(token, "password123")).status).toBe(400);
    await prisma.passwordResetToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await reset(token)).body.error.code).toBe("RESET_TOKEN_EXPIRED");
    expect((await login(PASSWORD)).status).toBe(200);
  });

  it("mudar a palavra-passe de outra forma, ou o endereço, invalida o link pedido antes", async () => {
    const { user, token: access } = await createUser("CUSTOMER", { email: EMAIL });
    const beforeChange = await requestLink();
    const changed = await request(app).post(`${API}/users/me/password`).set(auth(access)).send({ currentPassword: PASSWORD, newPassword: "Trocada-No-Perfil-1" });
    expect(changed.status).toBe(200);
    expect((await reset(beforeChange)).body.error.code).toBe("RESET_TOKEN_INVALID");

    const beforeEmail = await requestLink();
    await prisma.user.update({ where: { id: user.id }, data: { email: "outro@example.test" } });
    expect((await reset(beforeEmail)).body.error.code).toBe("RESET_TOKEN_INVALID");
  });

  it("a nova palavra-passe gerada pelo dono invalida o link pedido pelo funcionário", async () => {
    const fx = await createBusinessFixture("A");
    await prisma.user.update({ where: { id: fx.employee.user.id }, data: { email: EMAIL } });
    const token = await requestLink();
    expect((await request(app).post(`${API}/professionals/${fx.professional.id}/reset-password`).set(auth(fx.owner.token))).status).toBe(200);
    expect((await reset(token)).body.error.code).toBe("RESET_TOKEN_INVALID");
  });

  it("não reabre uma conta eliminada", async () => {
    const { user } = await createUser("CUSTOMER", { email: EMAIL });
    const token = await requestLink();
    await prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });
    expect((await reset(token)).body.error.code).toBe("RESET_TOKEN_INVALID");
  });

  it("numa conta por verificar, também confirma o e-mail e cria o espaço pedido no registo", async () => {
    await post("/auth/register", { name: "Ana Silva", email: EMAIL, password: PASSWORD, company: "Salão da Ana", category: "Barbearia" });
    const response = await reset(await requestLink());
    expect(response.body.data).toEqual({ passwordReset: true, role: "OWNER" });
    expect(await prisma.business.count({ where: { name: "Salão da Ana" } })).toBe(1);
    expect(await prisma.emailVerificationToken.count({ where: { usedAt: null } })).toBe(0);
    expect((await login(NEW_PASSWORD)).status).toBe(200);
  });
});
