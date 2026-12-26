import { generateKeyPairSync } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../../src/config/env";
import { resetRateLimits } from "../../src/shared/middleware/rateLimit";
import { captureSecurityLog } from "../../src/shared/securityLog";
import { signAccessToken } from "../../src/shared/utils/jwt";
import { internalProxyHeaders } from "../../../web/lib/internal-proxy";
import { app, auth, createBusinessFixture, createUser, PASSWORD, prisma, resetDatabase } from "./helpers";

// Quem pode ter um espaço: ninguém passa de cliente a dono sem a verificação anti-robôs, e
// nenhum outro perfil lá chega. A Cloudflare, o Resend, a Google e a Apple são mocks.

const API = "/api/v1";
const TOKEN = "token-da-cloudflare";
const SPACE = { name: "Espaço Novo", category: "Barbearia" };

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const appleToken = (email: string, audience: string, nonce?: string) =>
  jwt.sign({ email, email_verified: "true", ...(nonce ? { nonce } : {}) }, privateKey, { algorithm: "RS256", keyid: "k", issuer: "https://appleid.apple.com", audience, expiresIn: "5m" });

let action = "create-business";
let cloudflareDown = false;
let asked = 0;
let codes: string[] = [];
const json = (body: object) => new Response(JSON.stringify(body), { status: 200 });

beforeEach(async () => {
  await resetDatabase();
  resetRateLimits();
  action = "create-business";
  cloudflareDown = false;
  asked = 0;
  codes = [];
  captureSecurityLog(() => undefined);
  Object.assign(env, { TURNSTILE_SECRET_KEY: "segredo-ficticio", RESEND_API_KEY: "re_teste", EMAIL_FROM: "Agenda+ <teste@example.test>", APPLE_SERVICE_ID: "ao.agenda.web" });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("/turnstile/v0/siteverify")) {
        asked += 1;
        if (cloudflareDown) throw new TypeError("fetch failed");
        const ok = JSON.parse(init!.body as string).response === TOKEN;
        return json({ success: ok, action, "error-codes": ok ? [] : ["invalid-input-response"] });
      }
      if (url === "https://api.resend.com/emails") {
        codes.push(/\b\d{6}\b/.exec(JSON.parse(init!.body as string).text)![0]);
        return json({ id: "email" });
      }
      if (url === "https://appleid.apple.com/auth/keys") return json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "k", alg: "RS256", use: "sig" }] });
      throw new Error(`pedido inesperado: ${url}`);
    }),
  );
});
afterEach(() => {
  Object.assign(env, { TURNSTILE_SECRET_KEY: undefined, RESEND_API_KEY: undefined, EMAIL_FROM: undefined, APPLE_SERVICE_ID: undefined, EDGE_CLIENT_IP_HEADER: undefined });
  captureSecurityLog(null);
  vi.unstubAllGlobals();
});

const post = (path: string, body: object, headers: Record<string, string> = {}) => request(app).post(`${API}${path}`).set(headers).send(body);
const createSpace = (token: string, extra: object = {}, headers: Record<string, string> = {}) => post("/businesses", { ...SPACE, ...extra }, { ...auth(token), ...headers });
const code = (response: request.Response) => response.body.error?.code as string | undefined;
const roleOf = async (id: string) => (await prisma.user.findUniqueOrThrow({ where: { id } })).role;

describe("de cliente a dono", () => {
  it("o caminho direto pela API (registo sem token, código, login, criar espaço) está fechado", async () => {
    const account = { name: "Robô", email: "robo@example.test", password: PASSWORD };
    expect((await post("/auth/register", account)).status).toBe(201);
    expect((await post("/auth/email-verification/confirm", { email: account.email, code: codes[0] })).status).toBe(200);
    const session = (await post("/auth/login", account)).body.data;

    const response = await createSpace(session.accessToken);
    expect(response.status).toBe(403);
    expect(code(response)).toBe("TURNSTILE_REQUIRED");
    expect(await prisma.business.count()).toBe(0);
    expect(await roleOf(session.user.id)).toBe("CUSTOMER");
  });

  it("nem com token inválido, de outro formulário, enorme, assinado pelo painel ou com a Cloudflare em baixo", async () => {
    const { user, token } = await createUser("CUSTOMER");
    expect(code(await createSpace(token, {}, internalProxyHeaders("203.0.113.5")))).toBe("TURNSTILE_REQUIRED");
    expect(code(await createSpace(token, { turnstileToken: "inventado" }))).toBe("TURNSTILE_FAILED");
    const before = asked;
    expect(code(await createSpace(token, { turnstileToken: "x".repeat(2049) }))).toBe("TURNSTILE_FAILED");
    expect(asked).toBe(before);
    action = "register";
    expect(code(await createSpace(token, { turnstileToken: TOKEN }))).toBe("TURNSTILE_FAILED");
    cloudflareDown = true;
    expect(code(await createSpace(token, { turnstileToken: TOKEN }))).toBe("TURNSTILE_UNAVAILABLE");
    expect(await prisma.business.count()).toBe(0);
    expect(await roleOf(user.id)).toBe("CUSTOMER");
  });

  it("com um token válido o cliente cria o espaço e recebe a sessão de dono", async () => {
    const { user, token } = await createUser("CUSTOMER");
    const response = await createSpace(token, { turnstileToken: TOKEN });
    expect(response.status).toBe(201);
    expect(response.body.data.business.ownerId).toBe(user.id);
    expect(await roleOf(user.id)).toBe("OWNER");
    const mine = await request(app).get(`${API}/businesses/mine`).set(auth(response.body.data.tokens.accessToken));
    expect(mine.body.data).toHaveLength(1);
  });
});

describe("quem já é dono", () => {
  it("acrescenta espaços sem token, até 10 por hora", async () => {
    const { token } = await createUser("OWNER");
    for (let i = 0; i < 10; i++) expect((await createSpace(token)).status).toBe(201);
    expect(code(await createSpace(token))).toBe("RATE_LIMITED");
    expect(asked).toBe(0);
  });
});

describe("outras formas de chegar a dono", () => {
  it("funcionários e administradores não se tornam donos, nem com um token válido", async () => {
    for (const role of ["EMPLOYEE", "ADMIN"] as const) {
      const { user, token } = await createUser(role);
      const response = await createSpace(token, { turnstileToken: TOKEN });
      expect(response.status).toBe(403);
      expect(code(response)).toBe("AUTHORIZATION_ERROR");
      expect(await roleOf(user.id)).toBe(role);
    }
    expect(await prisma.business.count()).toBe(0);
  });

  it("o perfil e a verificação enviados no pedido são ignorados", async () => {
    const extra = { role: "OWNER", emailVerified: true, loginEnabled: true, pendingBusiness: SPACE, ownedBusinesses: { create: SPACE } };
    const created = await post("/auth/register", { name: "Ana", email: "ana@example.test", password: PASSWORD, ...extra });
    expect(created.status).toBe(201);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: created.body.data.user.id } })).toMatchObject({ role: "CUSTOMER", emailVerified: false });
    await post("/auth/email-verification/confirm", { email: "ana@example.test", code: codes[0] });
    expect(await roleOf(created.body.data.user.id)).toBe("CUSTOMER");

    const { user, token } = await createUser("CUSTOMER");
    await request(app).patch(`${API}/users/me`).set(auth(token)).send({ name: "Outro Nome", ...extra });
    expect(await roleOf(user.id)).toBe("CUSTOMER");
    expect(await prisma.business.count()).toBe(0);
    expect(await prisma.pendingBusiness.count()).toBe(0);
  });

  it("um token que diga OWNER não vale: conta o perfil guardado", async () => {
    const { user, token } = await createUser("CUSTOMER");
    const { sid } = jwt.decode(token) as { sid: string };
    const forged = signAccessToken({ sub: user.id, role: "OWNER", sid });
    expect(code(await createSpace(forged))).toBe("TURNSTILE_REQUIRED");
    expect((await request(app).get(`${API}/staff-activity`).set(auth(forged))).status).toBe(403);
  });

  it("ninguém assume, altera ou apaga o espaço de outra pessoa", async () => {
    const { business, owner, customer, employee } = await createBusinessFixture("A");
    const rival = await createUser("OWNER");

    // O dono é quem faz o pedido, mesmo que indique outro.
    const created = await createSpace(rival.token, { ownerId: owner.user.id, id: business.id });
    expect(created.body.data.business.ownerId).toBe(rival.user.id);
    expect(created.body.data.business.id).not.toBe(business.id);

    for (const { token } of [rival, customer, employee]) {
      const changed = await request(app).patch(`${API}/businesses/${business.id}`).set(auth(token)).send({ name: "Assumido", ownerId: rival.user.id });
      expect(changed.status).toBe(403);
      expect((await request(app).delete(`${API}/businesses/${business.id}`).set(auth(token))).status).toBe(403);
      const invited = await post("/professionals/invite", { businessId: business.id, name: "Eu", email: "eu@example.test" }, auth(token));
      expect(invited.status).toBe(403);
    }
    // Nem o próprio dono o passa a outro.
    await request(app).patch(`${API}/businesses/${business.id}`).set(auth(owner.token)).send({ name: "Espaço A", ownerId: rival.user.id });
    expect(await prisma.business.findUniqueOrThrow({ where: { id: business.id } })).toMatchObject({ name: "Espaço A", ownerId: owner.user.id });
  });
});

describe("conta criada com a Apple", () => {
  // As duas entradas da app: o ecrã do iPhone e, no Android, a página da Apple no browser.
  const native = (mode: string, email = "ana@icloud.test") => post("/auth/apple", { identityToken: appleToken(email, "com.nevrix.slotix"), mode, name: "Ana Apple", role: "OWNER", company: "Espaço", category: "Barbearia" });

  async function browser(mode: string, email: string) {
    const started = (await post("/auth/apple/mobile/start", { mode, returnUrl: "slotix://social" })).body.data;
    const params = new URL(started.url).searchParams;
    const callback = await request(app)
      .post(`${API}/auth/apple/mobile/callback`)
      .type("form")
      .send({ state: params.get("state"), id_token: appleToken(email, "ao.agenda.web", params.get("nonce")!), user: JSON.stringify({ name: { firstName: "Ana", lastName: "Android" } }) });
    expect(callback.status).toBe(303);
    const back = new URL(callback.headers.location).searchParams;
    return back.get("handoff") ? post("/auth/apple/mobile/exchange", { handoff: back.get("handoff"), verifier: started.verifier }) : back.get("error");
  }

  it("iPhone: cria um cliente verificado e com sessão, sem token nem código, e volta a entrar", async () => {
    expect(code(await native("login"))).toBe("SOCIAL_NOT_REGISTERED");
    const created = await native("register");
    expect(created.status).toBe(200);
    expect(created.body.data.user).toMatchObject({ name: "Ana Apple", email: "ana@icloud.test", role: "CUSTOMER", emailVerified: true });
    expect((await request(app).get(`${API}/users/me`).set(auth(created.body.data.accessToken))).status).toBe(200);
    expect((await native("login")).body.data.user.id).toBe(created.body.data.user.id);
    expect(code(await native("register"))).toBe("EMAIL_ALREADY_REGISTERED");
    expect(codes).toHaveLength(0);
    expect(asked).toBe(0);
    expect(await prisma.business.count()).toBe(0);
  });

  it("Android: o fluxo pelo browser cria a conta e entra", async () => {
    const created = (await browser("register", "ana.android@icloud.test")) as request.Response;
    expect(created.status).toBe(200);
    expect(created.body.data.user).toMatchObject({ name: "Ana Android", role: "CUSTOMER", emailVerified: true });
    expect(((await browser("login", "ana.android@icloud.test")) as request.Response).status).toBe(200);
    expect(await browser("register", "ana.android@icloud.test")).toBe("EMAIL_ALREADY_REGISTERED");
  });

  it("o primeiro espaço segue a mesma regra: recusado sem a verificação, criado com ela", async () => {
    const { accessToken, user } = (await native("register")).body.data;
    expect(code(await createSpace(accessToken))).toBe("TURNSTILE_REQUIRED");
    expect(await roleOf(user.id)).toBe("CUSTOMER");
    expect((await createSpace(accessToken, { turnstileToken: TOKEN })).status).toBe(201);
    expect(await roleOf(user.id)).toBe("OWNER");
  });

  it("conta para o limite de contas por ligação", async () => {
    Object.assign(env, { EDGE_CLIENT_IP_HEADER: "cf-connecting-ip" });
    const from = (ip: string, i: number) => post("/auth/apple", { identityToken: appleToken(`c${i}@icloud.test`, "com.nevrix.slotix"), mode: "register" }, { "CF-Connecting-IP": ip });
    for (let i = 0; i < 10; i++) expect((await from("203.0.113.8", i)).status).toBe(200);
    expect(code(await from("203.0.113.8", 10))).toBe("RATE_LIMITED");
    expect((await from("203.0.113.9", 11)).status).toBe(200);
  });
});

describe("IP de quem chama a API diretamente", () => {
  const lastIp = async (headers: Record<string, string>) => {
    const lines: string[] = [];
    captureSecurityLog((line) => lines.push(line));
    await post("/auth/login", { email: "ninguem@example.test", password: "errada" }, headers);
    return JSON.parse(lines[0].replace("[security] ", "")).ip as string;
  };

  it("sem EDGE_CLIENT_IP_HEADER, o cabeçalho enviado pelo cliente é ignorado", async () => {
    expect(await lastIp({ "CF-Connecting-IP": "203.0.113.7" })).not.toBe("203.0.113.7");
  });

  it("com ele, vale o IP da Cloudflare e nunca o X-Forwarded-For; um valor inválido não conta", async () => {
    Object.assign(env, { EDGE_CLIENT_IP_HEADER: "cf-connecting-ip" });
    expect(await lastIp({ "CF-Connecting-IP": "203.0.113.7", "X-Forwarded-For": "198.51.100.1" })).toBe("203.0.113.7");
    for (const bad of ["não-é-ip", "1.1.1.1, 2.2.2.2"]) expect(await lastIp({ "CF-Connecting-IP": encodeURI(bad), "X-Forwarded-For": "198.51.100.1" })).toMatch(/127\.0\.0\.1|::1/);
  });

  it("nos pedidos do painel continua a valer o IP assinado", async () => {
    Object.assign(env, { EDGE_CLIENT_IP_HEADER: "cf-connecting-ip" });
    expect(await lastIp({ "CF-Connecting-IP": "52.1.1.1", ...internalProxyHeaders("203.0.113.20") })).toBe("203.0.113.20");
  });
});
