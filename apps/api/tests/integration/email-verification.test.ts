import { createHash } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../../src/config/env";
import { issueTokens } from "../../src/modules/auth/auth.service";
import { realtimeHub, registerRealtimeListeners } from "../../src/modules/realtime";
import { domainEvents } from "../../src/shared/events/domainEvents";
import { resetRateLimits } from "../../src/shared/middleware/rateLimit";
import { forgetSessionUser } from "../../src/shared/sessionUsers";
import { signAccessToken } from "../../src/shared/utils/jwt";
import { app, auth, createBusinessFixture, createUser, PASSWORD, prisma, resetDatabase } from "./helpers";

// O e-mail só fica verificado quando o código enviado é confirmado pela API. O Resend é
// substituído por um mock que guarda o que lhe foi pedido; o resto é o código real.

const API = "/api/v1";
const EMAIL = "nova.conta@example.test";
const LOGIN_MESSAGE = "O teu endereço de e-mail ainda não foi verificado. Enviámos uma mensagem para a tua caixa de entrada. Verifica o teu e-mail para continuares.";

interface SentEmail {
  headers: Record<string, string>;
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
}
let outbox: SentEmail[] = [];
let resendStatus = 200;
let googleEmail: string | null = null;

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
  googleEmail = null;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "https://api.resend.com/emails") {
        if (resendStatus !== 200) return new Response(JSON.stringify({ message: "recusado para alguem@example.test" }), { status: resendStatus });
        outbox.push({ headers: init!.headers as Record<string, string>, ...JSON.parse(init!.body as string) });
        return new Response(JSON.stringify({ id: "email-1" }), { status: 200 });
      }
      if (googleEmail && url.startsWith("https://oauth2.googleapis.com/token")) return new Response(JSON.stringify({ access_token: "fake" }), { status: 200 });
      if (googleEmail && url.startsWith("https://www.googleapis.com/oauth2/v3/userinfo")) {
        return new Response(JSON.stringify({ email: googleEmail, email_verified: true, name: "Ana" }), { status: 200 });
      }
      throw new Error(`pedido inesperado: ${url}`);
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const post = (path: string, body: object, token?: string) => {
  const call = request(app).post(`${API}${path}`);
  return (token ? call.set(auth(token)) : call).send(body);
};
const register = (extra: object = {}) => post("/auth/register", { name: "Ana Silva", email: EMAIL, password: PASSWORD, ...extra });
const login = (email = EMAIL, password = PASSWORD) => post("/auth/login", { email, password });
const confirmLink = (token: string) => post("/auth/email-verification/confirm", { token });
const confirm = (code: string, email = EMAIL, verificationToken?: string) => post("/auth/email-verification/confirm", { email, code, verificationToken });
const status = (verificationToken: string) => post("/auth/email-verification/status", { verificationToken });
const resend = (body: object) => post("/auth/email-verification/resend", body);
const codeOf = (email: SentEmail) => /^Código: (\d{6})$/m.exec(email.text)![1];
// Um código de certeza errado.
const wrongFor = (code: string) => (code === "000000" ? "000001" : "000000");
const userByEmail = (email = EMAIL) => prisma.user.findUniqueOrThrow({ where: { email } });
// O último envio passa a ter sido há mais de um minuto.
const skipCooldown = () => prisma.emailVerificationToken.updateMany({ where: { usedAt: null, revokedAt: null }, data: { createdAt: new Date(Date.now() - 61_000) } });

describe("registo", () => {
  it("cria a conta por verificar, sem sessão, e pede o envio ao Resend", async () => {
    const response = await register();
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ emailVerificationRequired: true, emailSent: true, user: { email: EMAIL, emailVerified: false } });
    expect(response.body.data.accessToken).toBeUndefined();
    expect(response.body.data.refreshToken).toBeUndefined();
    expect(await prisma.refreshToken.count()).toBe(0);

    const user = await userByEmail();
    expect(user).toMatchObject({ emailVerified: false, emailVerifiedAt: null });

    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({ from: "Agenda+ <teste@example.test>", to: [EMAIL] });
    expect(outbox[0].headers.Authorization).toBe("Bearer re_chave_de_teste");
    expect(outbox[0].headers["Idempotency-Key"]).toBeTruthy();
    expect(outbox[0].html).toContain(`>${codeOf(outbox[0])}</td>`);
    expect(outbox[0].html).toContain("Agenda+");
    expect(outbox[0].html).toContain("10 minutos");
    // O código não vai no assunto (aparece no ecrã bloqueado) nem no endereço.
    expect(outbox[0].subject).not.toContain(codeOf(outbox[0]));
    expect(outbox[0].text).toContain(`https://painel.example.test/verificar-email#email=${encodeURIComponent(EMAIL)}`);
    expect(outbox[0].html).toContain("Não pediste este registo?");
  });

  it("guarda só um hash com chave do código, válido por 10 minutos, e nunca devolve o código na resposta", async () => {
    const response = await register();
    const code = codeOf(outbox[0]);
    expect(code).toMatch(/^\d{6}$/);
    expect(JSON.stringify(response.body)).not.toContain(`"${code}"`);

    const row = await prisma.emailVerificationToken.findFirstOrThrow();
    expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    // Um hash simples de seis dígitos descobria-se a experimentar todos.
    for (const plain of [code, `${row.id}${code}`, `${row.id}:${code}`]) expect(row.tokenHash).not.toBe(createHash("sha256").update(plain).digest("hex"));
    const minutes = (row.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(9.8);
    expect(minutes).toBeLessThanOrEqual(10);
  });

  it("guarda a palavra-passe só com hash, e confirmar o e-mail não a altera", async () => {
    await register();
    const before = (await userByEmail()).passwordHash;
    expect(before).toMatch(/^\$2[aby]\$/);
    await confirm(codeOf(outbox[0]));
    expect((await userByEmail()).passwordHash).toBe(before);
    expect(await prisma.user.count()).toBe(1);
  });

  it("ignora emailVerified, role e datas enviados pelo cliente", async () => {
    await register({ emailVerified: true, emailVerifiedAt: new Date().toISOString(), role: "OWNER" });
    expect(await userByEmail()).toMatchObject({ emailVerified: false, emailVerifiedAt: null, role: "CUSTOMER" });
  });

  it("um nome com texto ou link não passa para o e-mail, e o HTML é escapado", async () => {
    await register({ name: "https://burla.example <b>clique</b>" });
    expect(outbox[0].html).not.toContain("burla.example");
    expect(outbox[0].html).toContain("Olá!");
  });

  it("se o Resend recusar, a conta existe por verificar, a resposta di-lo e pode pedir logo outro e-mail", async () => {
    resendStatus = 403;
    const response = await register();
    expect(response.status).toBe(201);
    expect(response.body.data.emailSent).toBe(false);
    expect((await userByEmail()).emailVerified).toBe(false);
    // O endereço que o Resend cita não vai para os registos.
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("alguem@example.test");

    const failed = await resend({ verificationToken: response.body.data.verificationToken });
    expect(failed.status).toBe(502);
    expect(failed.body.error.code).toBe("EMAIL_SEND_FAILED");

    resendStatus = 200;
    expect((await resend({ verificationToken: response.body.data.verificationToken })).body.data).toEqual({ emailVerified: false, sent: true });
  });
});

describe("confirmação do código", () => {
  it("o código certo verifica o e-mail na base de dados, sem abrir sessão, e o login passa a funcionar", async () => {
    await register();
    const response = await confirm(codeOf(outbox[0]));
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ emailVerified: true, role: "CUSTOMER", loginEnabled: true });
    expect(await prisma.refreshToken.count()).toBe(0);
    const user = await userByEmail();
    expect(user.emailVerified).toBe(true);
    expect(user.emailVerifiedAt).toBeInstanceOf(Date);

    const session = await login();
    expect(session.status).toBe(200);
    expect(session.body.data.user.emailVerified).toBe(true);
    expect((await request(app).get(`${API}/users/me`).set(auth(session.body.data.accessToken))).status).toBe(200);
  });

  it("aceita o e-mail com maiúsculas e espaços, e recusa códigos com outro formato", async () => {
    await register();
    for (const bad of ["", "12345", "1234567", "12a456", "١٢٣٤٥٦"]) expect((await confirm(bad)).status).toBe(400);
    expect((await prisma.emailVerificationToken.findFirstOrThrow()).attempts).toBe(0);
    expect((await confirm(codeOf(outbox[0]), ` ${EMAIL.toUpperCase()} `)).status).toBe(200);
  });

  it("um código errado não verifica, e a resposta é igual para um endereço sem conta ou já verificado", async () => {
    await register();
    const { user: verified } = await createUser("CUSTOMER");
    const wrong = await confirm(wrongFor(codeOf(outbox[0])));
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.code).toBe("VERIFICATION_CODE_INVALID");
    for (const email of ["ninguem@example.test", verified.email]) {
      const other = await confirm("123456", email);
      expect(other.status).toBe(wrong.status);
      expect(other.body).toEqual(wrong.body);
    }
    expect((await userByEmail()).emailVerified).toBe(false);
  });

  it("o código de uma conta não serve para outra", async () => {
    await register();
    await register({ email: "outra@example.test" });
    const [mine, other] = outbox.map(codeOf);
    if (mine !== other) expect((await confirm(mine, "outra@example.test")).status).toBe(400);
    expect((await userByEmail("outra@example.test")).emailVerified).toBe(false);
  });

  it("à quinta tentativa errada o código morre, mesmo o certo; um código novo volta a funcionar", async () => {
    const { verificationToken } = (await register()).body.data;
    const code = codeOf(outbox[0]);
    for (let i = 0; i < 4; i++) expect((await confirm(wrongFor(code), EMAIL, verificationToken)).body.error.code).toBe("VERIFICATION_CODE_INVALID");
    const fifth = await confirm(wrongFor(code), EMAIL, verificationToken);
    expect(fifth.status).toBe(429);
    expect(fifth.body.error.code).toBe("VERIFICATION_ATTEMPTS_EXCEEDED");
    expect((await confirm(code, EMAIL, verificationToken)).body.error.code).toBe("VERIFICATION_ATTEMPTS_EXCEEDED");
    // Quem não provou a palavra-passe não fica a saber que a conta existe.
    expect((await confirm(code)).body.error.code).toBe("VERIFICATION_CODE_INVALID");
    expect((await userByEmail()).emailVerified).toBe(false);
    expect((await status(verificationToken)).body.data.codeExpiresIn).toBeNull();

    await skipCooldown();
    await resend({ verificationToken });
    expect((await confirm(codeOf(outbox[1]))).status).toBe(200);
  });

  it("tentativas simultâneas contam todas", async () => {
    await register();
    const code = codeOf(outbox[0]);
    await Promise.all(Array.from({ length: 8 }, () => confirm(wrongFor(code))));
    expect((await prisma.emailVerificationToken.findFirstOrThrow()).attempts).toBe(5);
    expect((await confirm(code)).status).toBe(400);
  });

  it("há um limite de pedidos por endereço, exista ou não a conta", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 21; i++) statuses.push((await confirm("123456", "ninguem@example.test")).status);
    expect(statuses.slice(0, 20).every((code) => code === 400)).toBe(true);
    expect(statuses[20]).toBe(429);
  });

  it("um código expirado não verifica", async () => {
    await register();
    await prisma.emailVerificationToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const response = await confirm(codeOf(outbox[0]));
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VERIFICATION_CODE_EXPIRED");
    expect((await userByEmail()).emailVerified).toBe(false);
  });

  it("um código já usado não volta a verificar", async () => {
    await register();
    const code = codeOf(outbox[0]);
    await confirm(code);
    await prisma.user.updateMany({ data: { emailVerified: false } });
    const again = await confirm(code);
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe("VERIFICATION_CODE_USED");
    expect((await userByEmail()).emailVerified).toBe(false);
  });

  it("dois envios do código ao mesmo tempo: só um conta", async () => {
    await register();
    const code = codeOf(outbox[0]);
    const statuses = (await Promise.all([confirm(code), confirm(code), confirm(code)])).map((r) => r.status).sort();
    expect(statuses).toEqual([200, 400, 400]);
  });

  it("um link enviado antes de haver códigos continua a funcionar, uma vez", async () => {
    const { verificationToken } = (await register()).body.data;
    const token = "link-antigo-".padEnd(43, "x");
    await prisma.emailVerificationToken.updateMany({
      data: { tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 20 * 3_600_000) },
    });
    expect((await status(verificationToken)).body.data.codeExpiresIn).toBeNull();
    expect((await confirmLink(`${token}x`)).body.error.code).toBe("VERIFICATION_TOKEN_INVALID");
    expect((await confirmLink(token)).body.data).toEqual({ emailVerified: true, role: "CUSTOMER", loginEnabled: true });
    expect((await confirmLink(token)).body.error.code).toBe("VERIFICATION_TOKEN_USED");
  });

  it("nem o código nem o hash guardado servem como token de link", async () => {
    await register();
    const { tokenHash } = await prisma.emailVerificationToken.findFirstOrThrow();
    for (const wrong of [codeOf(outbox[0]), tokenHash]) expect((await confirmLink(wrong)).body.error.code).toBe("VERIFICATION_TOKEN_INVALID");
  });

  it("um GET não verifica", async () => {
    await register();
    const response = await request(app).get(`${API}/auth/email-verification/confirm`).query({ email: EMAIL, code: codeOf(outbox[0]) });
    expect(response.status).toBe(404);
    expect((await userByEmail()).emailVerified).toBe(false);
  });
});

describe("por verificar continua por verificar", () => {
  it("consultar o estado (atualizar a página, reiniciar), voltar a entrar ou a registar-se não verifica", async () => {
    const { verificationToken } = (await register()).body.data;
    for (let i = 0; i < 3; i++) {
      const response = await status(verificationToken);
      expect(response.body.data).toMatchObject({ emailVerified: false, email: EMAIL, canChangeEmail: true });
      // O tempo que falta, para a contagem no ecrã.
      expect(response.body.data.codeExpiresIn).toBeGreaterThan(590);
      expect(response.body.data.codeExpiresIn).toBeLessThanOrEqual(600);
      expect(response.body.data.resendAvailableIn).toBeGreaterThan(50);
      expect(response.body.data.resendAvailableIn).toBeLessThanOrEqual(60);
    }
    await login();
    await login();
    expect((await register()).status).toBe(409);
    expect(await prisma.user.count()).toBe(1);
    expect((await userByEmail()).emailVerified).toBe(false);

    await confirm(codeOf(outbox[0]));
    expect((await status(verificationToken)).body.data).toEqual({ emailVerified: true, email: null, canChangeEmail: false, codeExpiresIn: null, resendAvailableIn: 0 });
  });

  it("o login é bloqueado com a mensagem certa e sem sessão; a password errada não revela o estado", async () => {
    await register();
    const blocked = await login();
    expect(blocked.status).toBe(403);
    expect(blocked.body.error).toMatchObject({ code: "EMAIL_NOT_VERIFIED", message: LOGIN_MESSAGE });
    expect(blocked.body.error.details.verificationToken).toBeTruthy();
    expect(blocked.body.data).toBeUndefined();
    expect(await prisma.refreshToken.count()).toBe(0);

    const wrong = await login(EMAIL, "Errada-Mesmo-1");
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe("AUTHENTICATION_ERROR");
    expect(wrong.body.error.details).toBeUndefined();
  });

  it("o token de verificação pendente não é uma sessão, e uma sessão não serve de token pendente", async () => {
    const { verificationToken } = (await register()).body.data;
    for (const path of ["/users/me", "/auth/me", "/appointments", "/payments", "/notifications", "/favorites", "/businesses/mine"]) {
      expect((await request(app).get(`${API}${path}`).set(auth(verificationToken))).status).toBe(401);
      expect((await request(app).get(`${API}${path}`)).status).toBe(401);
    }
    expect((await post("/auth/refresh", { refreshToken: verificationToken })).status).toBe(401);

    const other = await createUser("CUSTOMER");
    expect((await status(other.token)).status).toBe(401);
  });

  it("nenhuma sessão é emitida, e um access token bem assinado de uma conta por verificar é recusado", async () => {
    await register();
    const user = await userByEmail();
    await expect(issueTokens(user)).rejects.toMatchObject({ code: "EMAIL_NOT_VERIFIED" });

    const sessionId = "6f1c2b8e-0d4a-4c6e-9b1a-2f3d4e5f6a7b";
    await prisma.refreshToken.create({ data: { id: sessionId, userId: user.id, tokenHash: "x", expiresAt: new Date(Date.now() + 60_000) } });
    const forged = signAccessToken({ sub: user.id, role: "CUSTOMER", sid: sessionId });
    const response = await request(app).get(`${API}/users/me`).set(auth(forged));
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("EMAIL_NOT_VERIFIED");
  });

  it("uma sessão existente deixa de renovar se a conta deixar de estar verificada", async () => {
    const { user } = await createUser("CUSTOMER");
    const session = (await login(user.email)).body.data;
    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: false } });
    forgetSessionUser(user.id);
    const response = await post("/auth/refresh", { refreshToken: session.refreshToken });
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("EMAIL_NOT_VERIFIED");
  });

  it("entrar com Google não contorna a verificação de uma conta criada com password", async () => {
    await register();
    googleEmail = EMAIL;
    const response = await post("/auth/google", { code: "abc", redirectUri: "http://localhost:3001/api/auth/google/callback", mode: "login" });
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("EMAIL_NOT_VERIFIED");
    expect((await userByEmail()).emailVerified).toBe(false);
  });

  it("uma conta criada com Google entra logo: foi a Google que confirmou o endereço", async () => {
    googleEmail = "dona@example.test";
    const response = await post("/auth/google", {
      code: "abc", redirectUri: "http://localhost:3001/api/auth/google/callback", mode: "register", company: "Salão da Ana", category: "Barbearia",
    });
    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({ role: "OWNER", emailVerified: true });
    expect(outbox).toHaveLength(0);
  });
});

describe("reenvio", () => {
  it("envia um código novo, com novo prazo, e o anterior deixa de servir", async () => {
    const { verificationToken } = (await register()).body.data;
    await skipCooldown();
    expect((await resend({ verificationToken })).body.data).toEqual({ emailVerified: false, sent: true });
    expect(outbox).toHaveLength(2);

    const [first, second] = outbox.map(codeOf);
    expect((await status(verificationToken)).body.data.codeExpiresIn).toBeGreaterThan(590);
    if (first !== second) expect((await confirm(first)).body.error.code).toBe("VERIFICATION_CODE_INVALID");
    expect((await userByEmail()).emailVerified).toBe(false);
    expect((await confirm(second)).status).toBe(200);
  });

  it("no mínimo um minuto entre envios, também com pedidos simultâneos, e no máximo cinco por hora", async () => {
    const { verificationToken } = (await register()).body.data;
    const early = await resend({ verificationToken });
    expect(early.status).toBe(429);
    expect(early.body.error.code).toBe("VERIFICATION_RECENTLY_SENT");

    await skipCooldown();
    await Promise.all([resend({ verificationToken }), resend({ verificationToken })]);
    expect(outbox).toHaveLength(2);
    expect(await prisma.emailVerificationToken.count({ where: { usedAt: null, revokedAt: null } })).toBe(1);

    await resend({ verificationToken });
    await resend({ verificationToken });
    const limited = await resend({ verificationToken });
    expect(limited.body.error.code).toBe("RATE_LIMITED");
  });

  it("o limite de envios fica na base de dados: seis por hora e dez por dia, mesmo reiniciando a API", async () => {
    const { verificationToken } = (await register()).body.data;
    const again = async () => {
      resetRateLimits();
      await skipCooldown();
      return resend({ verificationToken });
    };
    // skipCooldown só recua o último envio: os seis ficam na mesma hora.
    for (let i = 0; i < 5; i++) expect((await again()).status).toBe(200);
    const limited = await again();
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe("VERIFICATION_SEND_LIMIT");
    expect(outbox).toHaveLength(6);
    // O último código enviado continua a servir.
    const ageAll = () => prisma.emailVerificationToken.updateMany({ data: { createdAt: new Date(Date.now() - 2 * 3_600_000) } });

    await ageAll();
    for (let i = 0; i < 4; i++) expect((await again()).status).toBe(200);
    await ageAll();
    expect((await again()).body.error.code).toBe("VERIFICATION_SEND_LIMIT");
    expect(outbox).toHaveLength(10);
    expect((await confirm(codeOf(outbox[9]))).status).toBe(200);
  });

  it("por endereço, a resposta é igual exista ou não a conta, e só envia a quem está por verificar", async () => {
    await register();
    await skipCooldown();
    const { user: verified } = await createUser("CUSTOMER");

    const pending = await resend({ email: EMAIL });
    const already = await resend({ email: verified.email });
    const unknown = await resend({ email: "ninguem@example.test" });
    for (const response of [pending, already, unknown]) {
      expect(response.status).toBe(202);
      expect(response.body).toEqual(pending.body);
    }
    await vi.waitFor(() => expect(outbox).toHaveLength(2), { timeout: 5000 });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(outbox.map((email) => email.to[0])).toEqual([EMAIL, EMAIL]);
  });
});

describe("corrigir o e-mail antes de verificar", () => {
  const change = (body: object) => post("/auth/email-verification/change-email", body);

  it("exige a password, invalida o código antigo e envia para o novo endereço", async () => {
    const { verificationToken } = (await register()).body.data;
    const oldCode = codeOf(outbox[0]);
    const email = "certo@example.test";

    expect((await change({ verificationToken, password: "Errada-Mesmo-1", email })).body.error.code).toBe("CURRENT_PASSWORD_INCORRECT");
    expect((await change({ verificationToken: "falso", password: PASSWORD, email })).status).toBe(401);

    const response = await change({ verificationToken, password: PASSWORD, email });
    expect(response.body.data).toEqual({ email, emailSent: true });
    expect(outbox[1].to).toEqual([email]);
    expect((await confirm(oldCode)).status).toBe(400);
    if (oldCode !== codeOf(outbox[1])) expect((await confirm(oldCode, email)).status).toBe(400);
    expect((await userByEmail(email)).emailVerified).toBe(false);
    expect((await confirm(codeOf(outbox[1]), email)).status).toBe(200);
    expect((await userByEmail(email)).emailVerified).toBe(true);
  });

  it("recusa um endereço já registado e uma conta já verificada", async () => {
    const { verificationToken } = (await register()).body.data;
    const { user: other } = await createUser("CUSTOMER");
    expect((await change({ verificationToken, password: PASSWORD, email: other.email })).status).toBe(409);
    await confirm(codeOf(outbox[0]));
    expect((await change({ verificationToken, password: PASSWORD, email: "outro@example.test" })).body.error.code).toBe("EMAIL_ALREADY_VERIFIED");
    expect((await userByEmail()).emailVerified).toBe(true);
  });
});

describe("funcionários", () => {
  const employeeEmail = "funcionario@example.test";

  async function invite() {
    const fx = await createBusinessFixture("A");
    const response = await post("/professionals/invite", { businessId: fx.business.id, name: "Bruno", email: employeeEmail }, fx.owner.token);
    return { fx, response };
  }

  it("fica por verificar e sem acesso até introduzir o código recebido na sua caixa de entrada", async () => {
    const { response } = await invite();
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ emailVerified: false, emailSent: true });
    expect((await userByEmail(employeeEmail)).emailVerified).toBe(false);
    expect(outbox[0].to).toEqual([employeeEmail]);
    expect(outbox[0].text).toContain("Espaço A");

    // Nem o código nem a palavra-passe vão para o sítio errado.
    const { temporaryPassword } = response.body.data;
    expect(JSON.stringify(response.body)).not.toContain(`"${codeOf(outbox[0])}"`);
    expect(outbox[0].text).not.toContain(temporaryPassword);

    expect((await login(employeeEmail, temporaryPassword)).body.error.code).toBe("EMAIL_NOT_VERIFIED");
    expect((await confirm(codeOf(outbox[0]), employeeEmail)).body.data).toEqual({ emailVerified: true, role: "EMPLOYEE", loginEnabled: true });
    expect((await login(employeeEmail, temporaryPassword)).status).toBe(200);
  });

  it("com sendVerification: false o código só é enviado quando o dono conclui o cadastro", async () => {
    const fx = await createBusinessFixture("A");
    const response = await post("/professionals/invite", { businessId: fx.business.id, name: "Bruno", email: employeeEmail, cashier: true, sendVerification: false }, fx.owner.token);
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ emailVerified: false, emailSent: false });
    expect(response.body.data.temporaryPassword).toEqual(expect.any(String));
    expect(outbox).toHaveLength(0);

    const finished = await post(`/professionals/${response.body.data.professional.id}/resend-verification`, {}, fx.owner.token);
    expect(finished.body.data).toEqual({ emailVerified: false, sent: true });
    expect(outbox).toHaveLength(1);
    // O operador de caixa segue para o login depois de confirmar.
    expect(outbox[0].text).not.toContain("equipa=1");
    expect((await confirm(codeOf(outbox[0]), employeeEmail)).status).toBe(200);
    expect((await login(employeeEmail, response.body.data.temporaryPassword)).status).toBe(200);
  });

  it("quem não é operador de caixa só confirma o e-mail: não recebe senha nem consegue ter sessão", async () => {
    const fx = await createBusinessFixture("A");
    const response = await post("/professionals/invite", { businessId: fx.business.id, name: "Bruno", email: employeeEmail, cashier: false }, fx.owner.token);
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ temporaryPassword: null, emailSent: true });
    expect(outbox[0].text).toContain("não precisas de palavra-passe");
    expect(outbox[0].text).toContain("&equipa=1");

    expect((await confirm(codeOf(outbox[0]), employeeEmail)).body.data).toEqual({ emailVerified: true, role: "EMPLOYEE", loginEnabled: false });
    const accounts = await request(app).get(`${API}/professionals/accounts`).query({ businessId: fx.business.id }).set(auth(fx.owner.token));
    expect(accounts.body.data).toContainEqual(expect.objectContaining({ email: employeeEmail, emailVerified: true, cashier: false }));

    // Nenhum caminho lhe dá uma senha ou uma sessão.
    const { id } = response.body.data.professional;
    expect((await post(`/professionals/${id}/reset-password`, {}, fx.owner.token)).status).toBe(409);
    expect((await post("/auth/password-reset/request", { email: employeeEmail })).body.error.code).toBe("LOGIN_NOT_ALLOWED");
    expect(await prisma.passwordResetToken.count()).toBe(0);
    await prisma.user.update({ where: { email: employeeEmail }, data: { passwordHash: fx.owner.user.passwordHash } });
    expect((await login(employeeEmail)).body.error.code).toBe("LOGIN_NOT_ALLOWED");
    expect(await prisma.refreshToken.count({ where: { user: { email: employeeEmail } } })).toBe(0);
  });

  it("ao confirmar o código, o painel do dono é avisado em tempo real, e só o dele", async () => {
    domainEvents.removeAllListeners("EmailVerified");
    registerRealtimeListeners();
    const send = vi.spyOn(realtimeHub, "send");
    const { fx, response } = await invite();
    const code = codeOf(outbox[0]);

    expect((await confirm(wrongFor(code), employeeEmail)).status).toBe(400);
    expect(send).not.toHaveBeenCalled();

    expect((await confirm(code, employeeEmail)).status).toBe(200);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send).toHaveBeenCalledWith([fx.owner.user.id], {
      type: "team",
      data: { professionalId: response.body.data.professional.id, businessId: fx.business.id, change: "email_verified" },
    });
  });

  it("recusa um endereço com formato inválido sem criar nada", async () => {
    const fx = await createBusinessFixture("A");
    const response = await post("/professionals/invite", { businessId: fx.business.id, name: "Bruno", email: "isto-nao-e-email" }, fx.owner.token);
    expect(response.status).toBe(400);
    expect(await prisma.professional.count()).toBe(1);
    expect(outbox).toHaveLength(0);
  });

  it("o dono vê o estado e pode reenviar, mas não confirmar nem desviar o e-mail", async () => {
    const { fx, response } = await invite();
    const { professional, temporaryPassword } = response.body.data;

    const accounts = await request(app).get(`${API}/professionals/accounts`).query({ businessId: fx.business.id }).set(auth(fx.owner.token));
    expect(accounts.body.data).toContainEqual({ professionalId: professional.id, email: employeeEmail, phone: null, emailVerified: false, cashier: true });

    await skipCooldown();
    const again = await post(`/professionals/${professional.id}/resend-verification`, {}, fx.owner.token);
    expect(again.body.data).toEqual({ emailVerified: false, sent: true });
    expect(outbox[1].to).toEqual([employeeEmail]);
    expect(JSON.stringify(again.body)).not.toContain(`"${codeOf(outbox[1])}"`);

    await request(app).patch(`${API}/professionals/${professional.id}`).set(auth(fx.owner.token)).send({ emailVerified: true, active: true });
    expect((await userByEmail(employeeEmail)).emailVerified).toBe(false);

    // Conhecer a palavra-passe inicial não deixa trocar o endereço por um seu.
    const { verificationToken } = (await login(employeeEmail, temporaryPassword)).body.error.details;
    const diverted = await post("/auth/email-verification/change-email", { verificationToken, password: temporaryPassword, email: "dono@example.test" });
    expect(diverted.status).toBe(403);
  });

  it("o estado e o reenvio são só do dono daquele espaço, e a lista pública não os mostra", async () => {
    const { fx, response } = await invite();
    const { professional } = response.body.data;
    const other = await createBusinessFixture("B");

    for (const token of [other.owner.token, fx.employee.token, fx.customer.token]) {
      expect((await request(app).get(`${API}/professionals/accounts`).query({ businessId: fx.business.id }).set(auth(token))).status).toBe(403);
      expect((await post(`/professionals/${professional.id}/resend-verification`, {}, token)).status).toBe(403);
    }
    expect((await request(app).get(`${API}/professionals/accounts`).query({ businessId: fx.business.id })).status).toBe(401);
    const listed = await request(app).get(`${API}/professionals`).query({ businessId: fx.business.id });
    expect(JSON.stringify(listed.body)).not.toMatch(/emailVerified|@example\.test/);
  });
});

describe("criação de espaços", () => {
  it("o espaço pedido no registo só é criado quando o e-mail é verificado, e uma única vez", async () => {
    const response = await register({ company: "Barbearia Central", category: "Barbearia", phone: "+244 923 111 222" });
    expect(response.status).toBe(201);
    expect(await prisma.business.count()).toBe(0);
    expect((await userByEmail()).role).toBe("CUSTOMER");
    await login();
    expect(await prisma.business.count()).toBe(0);

    const code = codeOf(outbox[0]);
    expect((await confirm(code)).body.data).toEqual({ emailVerified: true, role: "OWNER", loginEnabled: true });
    await confirm(code);
    const businesses = await prisma.business.findMany();
    expect(businesses).toHaveLength(1);
    expect(businesses[0]).toMatchObject({ name: "Barbearia Central", category: "Barbearia", phone: "+244 923 111 222", ownerId: (await userByEmail()).id });
    expect(await prisma.pendingBusiness.count()).toBe(0);

    const session = (await login()).body.data;
    const mine = await request(app).get(`${API}/businesses/mine`).set(auth(session.accessToken));
    expect(mine.body.data).toHaveLength(1);
  });

  it("recusa uma categoria desconhecida antes de criar a conta", async () => {
    const response = await register({ company: "Barbearia Central", category: "Inventada" });
    expect(response.body.error.code).toBe("CATEGORY_REQUIRED");
    expect(await prisma.user.count()).toBe(0);
  });

  it("chamar POST /businesses diretamente não contorna a verificação", async () => {
    const { verificationToken } = (await register()).body.data;
    expect((await post("/businesses", { name: "Atalho", category: "Barbearia" })).status).toBe(401);
    expect((await post("/businesses", { name: "Atalho", category: "Barbearia" }, verificationToken)).status).toBe(401);

    // Mesmo com uma sessão ainda em cache de quando a conta estava verificada.
    const { user, token } = await createUser("CUSTOMER");
    expect((await request(app).get(`${API}/users/me`).set(auth(token))).status).toBe(200);
    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: false } });
    const response = await post("/businesses", { name: "Atalho", category: "Barbearia" }, token);
    expect(response.body.error.code).toBe("EMAIL_NOT_VERIFIED");
    expect(await prisma.business.count()).toBe(0);
  });

  it("uma conta verificada continua a poder criar espaços", async () => {
    const { token } = await createUser("CUSTOMER");
    expect((await post("/businesses", { name: "Espaço Novo", category: "Barbearia" }, token)).status).toBe(201);
  });
});

describe("endereço preso numa conta nunca confirmada", () => {
  const OTHER = "Outra-Password-9";
  const age = (days: number, email = EMAIL) => prisma.user.update({ where: { email }, data: { createdAt: new Date(Date.now() - days * 24 * 3_600_000) } });
  const registerAgain = (extra: object = {}) => post("/auth/register", { name: "Rita Costa", email: EMAIL, password: OTHER, ...extra });

  it("antes de 7 dias, registar o mesmo endereço é recusado e a conta pendente fica igual", async () => {
    await register({ company: "Salão da Ana", category: "Salão" });
    await age(6.9);
    const before = await userByEmail();

    const response = await registerAgain();
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EMAIL_ALREADY_REGISTERED");
    expect(await userByEmail()).toEqual(before);
    expect((await confirm(codeOf(outbox[0]))).status).toBe(200);
  });

  it("depois de 7 dias, o novo registo é outra conta: não herda nada e também tem de confirmar", async () => {
    const first = (await register({ company: "Salão da Ana", category: "Salão", phone: "923111222" })).body.data;
    const oldCode = codeOf(outbox[0]);
    await age(8);

    const response = await registerAgain({ company: "Barbearia da Rita", category: "Barbearia" });
    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({ name: "Rita Costa", emailVerified: false, phone: null });
    expect(response.body.data.user.id).not.toBe(first.user.id);

    // A conta antiga não é apagada: fecha-se e larga o endereço.
    const old = await prisma.user.findUniqueOrThrow({ where: { id: first.user.id }, include: { pendingBusiness: true } });
    expect(old).toMatchObject({ emailVerified: false, name: "Ana Silva" });
    expect(old.email).not.toBe(EMAIL);
    expect(old.deletedAt).not.toBeNull();
    expect(old.pendingBusiness?.name).toBe("Salão da Ana");

    // Nada do que servia para a conta antiga serve para a nova.
    if (oldCode !== codeOf(outbox[1])) expect((await confirm(oldCode)).body.error.code).toBe("VERIFICATION_CODE_INVALID");
    expect((await status(first.verificationToken)).status).toBe(401);
    expect((await resend({ verificationToken: first.verificationToken })).status).toBe(401);
    expect((await post("/auth/email-verification/change-email", { verificationToken: first.verificationToken, password: PASSWORD, email: "x@example.test" })).status).toBe(401);
    expect((await login(EMAIL, PASSWORD)).status).toBe(401);
    expect((await login(EMAIL, OTHER)).body.error.code).toBe("EMAIL_NOT_VERIFIED");

    expect((await confirm(codeOf(outbox[1]))).status).toBe(200);
    expect((await login(EMAIL, OTHER)).status).toBe(200);
    expect((await prisma.business.findMany()).map((b) => b.name)).toEqual(["Barbearia da Rita"]);
  });

  it("sem ninguém a pedir o endereço, a conta com mais de 7 dias ainda se pode confirmar", async () => {
    const { verificationToken } = (await register()).body.data;
    await age(20);
    await skipCooldown();
    expect((await resend({ verificationToken })).status).toBe(200);
    expect((await confirm(codeOf(outbox[1]))).status).toBe(200);
    expect((await login()).status).toBe(200);
  });

  it("a Google liberta o endereço do seu dono, numa conta nova; entrar continua a não contornar a verificação", async () => {
    const first = (await register()).body.data;
    await age(8);
    googleEmail = EMAIL;
    const redirectUri = "http://localhost:3001/api/auth/google/callback";
    Object.assign(env, { GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "segredo", WEB_URL: "http://localhost:3001" });

    expect((await post("/auth/google", { code: "c", redirectUri, mode: "login" })).body.error.code).toBe("EMAIL_NOT_VERIFIED");
    const response = await post("/auth/google", { code: "c", redirectUri, mode: "register", company: "Spa", category: "SPA", phone: "923111222" });
    expect(response.status).toBeLessThan(300);
    expect(response.body.data.user).toMatchObject({ emailVerified: true, role: "OWNER", phone: "923111222" });
    expect(await prisma.business.findFirst({ where: { ownerId: response.body.data.user.id } })).toMatchObject({ name: "Spa", phone: "923111222" });
    expect(response.body.data.user.id).not.toBe(first.user.id);
    expect((await login(EMAIL, PASSWORD)).status).toBe(401);
  });

  it("nunca liberta contas verificadas, também as anteriores à verificação (sem data)", async () => {
    await createUser("CUSTOMER", { email: EMAIL });
    await age(400);
    expect((await registerAgain()).status).toBe(409);
    await prisma.user.update({ where: { email: EMAIL }, data: { emailVerifiedAt: null } });
    expect((await registerAgain()).status).toBe(409);
    expect(await userByEmail()).toMatchObject({ emailVerified: true, deletedAt: null });
  });

  it("nunca liberta contas por verificar que já foram usadas (criadas pela API antiga): sessão, espaço ou equipa", async () => {
    const session = await createUser("CUSTOMER", { email: "sessao@example.test" });
    const fx = await createBusinessFixture("A");
    await prisma.refreshToken.deleteMany({ where: { userId: { not: session.user.id } } });
    const long = new Date(Date.now() - 60 * 24 * 3_600_000);
    await prisma.user.updateMany({ data: { emailVerified: false, emailVerifiedAt: null, createdAt: long } });
    // Cliente sem sessão guardada, mas com uma marcação.
    await prisma.appointment.create({
      data: { businessId: fx.business.id, clientId: fx.customer.user.id, serviceId: fx.service.id, professionalId: fx.professional.id, scheduledAt: new Date(), durationMinutes: 30, price: 1 },
    });

    for (const { user } of [session, fx.owner, fx.employee, fx.customer]) {
      expect((await post("/auth/register", { name: "Rita Costa", email: user.email, password: OTHER })).status).toBe(409);
    }
    expect(await prisma.user.count({ where: { deletedAt: { not: null } } })).toBe(0);
    expect(await prisma.business.count()).toBe(1);
    expect(await prisma.professional.count()).toBe(1);
  });

  it("um funcionário convidado e por confirmar mantém o lugar; convidar com um endereço abandonado funciona", async () => {
    const fx = await createBusinessFixture("A");
    const invite = (email: string) => post("/professionals/invite", { businessId: fx.business.id, name: "Rui Dias", email }, fx.owner.token);
    expect((await invite("rui@example.test")).status).toBe(201);
    await age(30, "rui@example.test");
    expect((await post("/auth/register", { name: "Rita Costa", email: "rui@example.test", password: OTHER })).status).toBe(409);
    expect(await prisma.professional.count()).toBe(2);

    await register();
    await age(8);
    const response = await invite(EMAIL);
    expect(response.status).toBe(201);
    expect(await userByEmail()).toMatchObject({ role: "EMPLOYEE", name: "Rui Dias", emailVerified: false });
  });

  it("registos simultâneos com o endereço libertado criam uma só conta", async () => {
    await register();
    await age(8);
    const statuses = (await Promise.all([registerAgain(), registerAgain(), registerAgain()])).map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409]);
    expect(await prisma.user.count({ where: { deletedAt: null } })).toBe(1);
  });

  it("confirmar e registar ao mesmo tempo: ou a conta antiga fica confirmada, ou o código morre; nunca as duas", async () => {
    for (let round = 0; round < 6; round++) {
      await resetDatabase();
      resetRateLimits();
      outbox = [];
      await register();
      const oldId = (await userByEmail()).id;
      await age(8);
      const [confirmed, registered] = await Promise.all([confirm(codeOf(outbox[0])), registerAgain()]);
      expect([200, 400]).toContain(confirmed.status);
      expect(registered.status).toBe(confirmed.status === 200 ? 409 : 201);
      const old = await prisma.user.findUniqueOrThrow({ where: { id: oldId } });
      expect(old.emailVerified).toBe(confirmed.status === 200);
      expect(old.deletedAt === null).toBe(confirmed.status === 200);
    }
  });
});
