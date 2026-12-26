import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../../src/config/env";
import { resetRateLimits } from "../../src/shared/middleware/rateLimit";
import { captureSecurityLog } from "../../src/shared/securityLog";
import { internalProxyHeaders } from "../../../web/lib/internal-proxy";
import { app, createUser, PASSWORD, prisma, resetDatabase } from "./helpers";

// A Cloudflare, o Resend e a Google são mocks; o resto é o código real, incluindo a assinatura
// dos pedidos do painel.

const API = "/api/v1";
const SECRET = "segredo-ficticio-do-turnstile";
const TOKEN = "token-da-cloudflare";
const IP = "203.0.113.50";

let cloudflare: (body: Record<string, string>) => Response | Promise<Response>;
let asked: Record<string, string>[] = [];
let emails: { to: string[]; text: string }[] = [];
let googleEmail = "";
let lines: string[] = [];

const answer = (body: object, status = 200) => new Response(JSON.stringify(body), { status });
const passes = (body: Record<string, string>) => answer({ success: body.response === TOKEN, action: "register", "error-codes": body.response === TOKEN ? [] : ["invalid-input-response"] });
const events = () => lines.map((line) => JSON.parse(line.replace("[security] ", "")) as Record<string, unknown>);

beforeEach(async () => {
  await resetDatabase();
  resetRateLimits();
  asked = [];
  emails = [];
  lines = [];
  cloudflare = passes;
  captureSecurityLog((line) => lines.push(line));
  Object.assign(env, { TURNSTILE_SECRET_KEY: SECRET, RESEND_API_KEY: "re_teste", EMAIL_FROM: "Agenda+ <teste@example.test>" });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
        const body = JSON.parse(init!.body as string) as Record<string, string>;
        asked.push(body);
        return cloudflare(body);
      }
      if (url === "https://api.resend.com/emails") {
        emails.push(JSON.parse(init!.body as string));
        return answer({ id: "email" });
      }
      if (url.startsWith("https://oauth2.googleapis.com/token")) return answer({ access_token: "fake" });
      if (url.startsWith("https://www.googleapis.com/oauth2/v3/userinfo")) return answer({ email: googleEmail, email_verified: true, name: "Ana" });
      throw new Error(`pedido inesperado: ${url}`);
    }),
  );
});
afterEach(() => {
  Object.assign(env, { TURNSTILE_SECRET_KEY: undefined, TURNSTILE_ENFORCE_APP: undefined, RESEND_API_KEY: undefined, EMAIL_FROM: undefined, NODE_ENV: "test" });
  captureSecurityLog(null);
  vi.unstubAllGlobals();
});

let n = 0;
const newEmail = () => `conta-${n++}@example.test`;
// Pelo painel (assinado, com o IP da pessoa) ou diretamente à API, como a app.
const dashboard = (path: string, body: object, ip = IP) => request(app).post(`${API}${path}`).set(internalProxyHeaders(ip)).send(body);
const direct = (path: string, body: object) => request(app).post(`${API}${path}`).send(body);
const SPACE = { company: "Barbearia Central", category: "Barbearia" };
const account = (extra: object = {}) => ({ name: "Barbearia Central", email: newEmail(), password: PASSWORD, ...extra });
const code = (response: request.Response) => response.body.error?.code as string | undefined;

describe("cadastro", () => {
  it("com um token válido cria a conta, e a Cloudflare recebe o segredo, o token e o IP", async () => {
    const response = await dashboard("/auth/register", account({ ...SPACE, turnstileToken: TOKEN }));
    expect(response.status).toBe(201);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ secret: SECRET, response: TOKEN, remoteip: IP });
  });

  it("sem token, com token inválido, repetido ou de outro formulário não cria nada nem envia e-mail", async () => {
    const cases: [object, typeof cloudflare, string][] = [
      [{}, passes, "TURNSTILE_REQUIRED"],
      [{ turnstileToken: "" }, passes, "TURNSTILE_REQUIRED"],
      [{ turnstileToken: "inventado" }, passes, "TURNSTILE_FAILED"],
      [{ turnstileToken: TOKEN }, () => answer({ success: false, "error-codes": ["timeout-or-duplicate"] }), "TURNSTILE_FAILED"],
      [{ turnstileToken: TOKEN }, () => answer({ success: true, action: "login" }), "TURNSTILE_FAILED"],
      [{ turnstileToken: TOKEN }, () => answer({ success: true }), "TURNSTILE_FAILED"],
    ];
    for (const [extra, reply, expected] of cases) {
      cloudflare = reply;
      const response = await dashboard("/auth/register", account({ ...SPACE, ...extra }));
      expect(response.status).toBe(403);
      expect(code(response)).toBe(expected);
    }
    expect(await prisma.user.count()).toBe(0);
    expect(emails).toHaveLength(0);
  });

  it("um token demasiado longo é recusado sem perguntar à Cloudflare", async () => {
    expect((await dashboard("/auth/register", account({ turnstileToken: "x".repeat(2049) }))).status).toBe(400);
    expect(asked).toHaveLength(0);
  });

  it("se a Cloudflare não responder, falhar ou recusar a nossa chave, não cria a conta", async () => {
    const replies: (typeof cloudflare)[] = [
      () => Promise.reject(new TypeError("fetch failed")),
      () => new Response("<html>502</html>", { status: 502 }),
      () => answer({ success: false, "error-codes": ["internal-error"] }),
      () => answer({ success: false, "error-codes": ["invalid-input-secret"] }),
    ];
    for (const reply of replies) {
      cloudflare = reply;
      const response = await dashboard("/auth/register", account({ turnstileToken: TOKEN }));
      expect(response.status).toBe(503);
      expect(code(response)).toBe("TURNSTILE_UNAVAILABLE");
    }
    expect(await prisma.user.count()).toBe(0);
    expect(events().filter((event) => event.event === "turnstile_unavailable")).toHaveLength(replies.length);
  });

  it("uma falha passageira é repetida com a mesma chave de idempotência", async () => {
    cloudflare = (body) => (asked.length === 1 ? Promise.reject(new TypeError("fetch failed")) : passes(body));
    expect((await dashboard("/auth/register", account({ turnstileToken: TOKEN }))).status).toBe(201);
    expect(asked).toHaveLength(2);
    expect(asked[0].idempotency_key).toBe(asked[1].idempotency_key);
  });

  it("as chaves de teste servem em desenvolvimento, nunca em produção", async () => {
    cloudflare = () => answer({ success: true, "error-codes": [], metadata: { result_with_testing_key: true } });
    expect((await dashboard("/auth/register", account({ turnstileToken: TOKEN }))).status).toBe(201);
    Object.assign(env, { NODE_ENV: "production" });
    expect(code(await dashboard("/auth/register", account({ turnstileToken: TOKEN })))).toBe("TURNSTILE_UNAVAILABLE");
  });

  it("chamar a API diretamente não contorna a verificação de um cadastro com espaço", async () => {
    expect(code(await direct("/auth/register", account(SPACE)))).toBe("TURNSTILE_REQUIRED");
    expect(await prisma.user.count()).toBe(0);
  });

  it("sem a Secret Key a verificação está desligada", async () => {
    Object.assign(env, { TURNSTILE_SECRET_KEY: undefined });
    expect((await dashboard("/auth/register", account(SPACE))).status).toBe(201);
    expect(asked).toHaveLength(0);
  });
});

describe("app móvel", () => {
  it("continua a criar contas de cliente, a entrar e a pedir o código sem token", async () => {
    const body = account();
    expect((await direct("/auth/register", body)).status).toBe(201);
    expect((await direct("/auth/email-verification/resend", { email: body.email })).status).toBe(202);
    for (let i = 0; i < 4; i++) expect((await direct("/auth/login", { email: body.email, password: "errada" })).status).toBe(401);
  });

  it("um token que a app envie já é verificado", async () => {
    expect(code(await direct("/auth/register", account({ turnstileToken: "inventado" })))).toBe("TURNSTILE_FAILED");
    expect((await direct("/auth/register", account({ turnstileToken: TOKEN }))).status).toBe(201);
  });

  it("com TURNSTILE_ENFORCE_APP passa a ser exigido em todos os pedidos (segunda fase)", async () => {
    Object.assign(env, { TURNSTILE_ENFORCE_APP: "true" });
    expect(code(await direct("/auth/register", account()))).toBe("TURNSTILE_REQUIRED");
    expect(code(await direct("/auth/email-verification/resend", { email: newEmail() }))).toBe("TURNSTILE_REQUIRED");
    expect((await direct("/auth/register", account({ turnstileToken: TOKEN }))).status).toBe(201);
  });
});

describe("login", () => {
  const wrong = (email: string, ip = IP, extra: object = {}) => dashboard("/auth/login", { email, password: "errada", ...extra }, ip);

  it("só pede a verificação depois de 3 palavras-passe erradas, mesmo de ligações diferentes", async () => {
    const { user } = await createUser("OWNER");
    for (let i = 0; i < 3; i++) expect((await wrong(user.email, `203.0.113.${60 + i}`)).status).toBe(401);
    expect(asked).toHaveLength(0);

    const right = { email: user.email, password: PASSWORD };
    expect(code(await dashboard("/auth/login", right, "203.0.113.70"))).toBe("TURNSTILE_REQUIRED");
    cloudflare = () => answer({ success: true, action: "login" });
    expect((await dashboard("/auth/login", { ...right, turnstileToken: TOKEN }, "203.0.113.70")).status).toBe(200);
    // Entrar limpa a contagem da conta.
    expect((await dashboard("/auth/login", right, "203.0.113.70")).status).toBe(200);
  });

  it("uma ligação que experimenta várias contas também passa a precisar dela, e só essa", async () => {
    for (let i = 0; i < 3; i++) await wrong(newEmail());
    expect(code(await wrong(newEmail()))).toBe("TURNSTILE_REQUIRED");
    expect((await wrong(newEmail(), "203.0.113.99")).status).toBe(401);
  });

  it("um endereço sem conta comporta-se como um com conta", async () => {
    const email = newEmail();
    for (let i = 0; i < 3; i++) await wrong(email, `203.0.113.${80 + i}`);
    expect(code(await wrong(email, "203.0.113.90"))).toBe("TURNSTILE_REQUIRED");
  });

  it("um token inválido é recusado; com a Cloudflare em baixo decide a palavra-passe", async () => {
    const { user } = await createUser("OWNER");
    for (let i = 0; i < 3; i++) await wrong(user.email);
    const right = { email: user.email, password: PASSWORD, turnstileToken: "inventado" };
    expect(code(await dashboard("/auth/login", right))).toBe("TURNSTILE_FAILED");
    cloudflare = () => Promise.reject(new TypeError("fetch failed"));
    expect((await wrong(user.email, IP, { turnstileToken: TOKEN })).status).toBe(401);
    expect((await dashboard("/auth/login", right)).status).toBe(200);
  });
});

describe("código por e-mail", () => {
  it("o fluxo completo continua igual: cadastro, reenvio, confirmação e login", async () => {
    const body = account({ ...SPACE, turnstileToken: TOKEN });
    const created = await dashboard("/auth/register", body);
    const { verificationToken } = created.body.data;
    expect(code(await dashboard("/auth/login", { email: body.email, password: PASSWORD }))).toBe("EMAIL_NOT_VERIFIED");

    // Quem tem o cadastro pendente não precisa de outro token; o limite de um por minuto mantém-se.
    expect(code(await dashboard("/auth/email-verification/resend", { verificationToken }))).toBe("VERIFICATION_RECENTLY_SENT");
    expect(asked).toHaveLength(1);

    const sent = /\b\d{6}\b/.exec(emails[0].text)![0];
    expect((await dashboard("/auth/email-verification/confirm", { email: body.email, code: sent })).status).toBe(200);
    expect((await dashboard("/auth/login", { email: body.email, password: PASSWORD })).status).toBe(200);
    expect(await prisma.business.count()).toBe(1);
  });

  it("o reenvio para um endereço escrito à mão precisa de um token deste formulário", async () => {
    const email = newEmail();
    expect(code(await dashboard("/auth/email-verification/resend", { email }))).toBe("TURNSTILE_REQUIRED");
    expect(code(await dashboard("/auth/email-verification/resend", { email, turnstileToken: TOKEN }))).toBe("TURNSTILE_FAILED");
    cloudflare = () => answer({ success: true, action: "resend-verification" });
    expect((await dashboard("/auth/email-verification/resend", { email, turnstileToken: TOKEN })).status).toBe(202);
  });
});

describe("limite de contas por ligação", () => {
  const signup = (ip = IP, extra: object = {}) => dashboard("/auth/register", account({ turnstileToken: TOKEN, ...extra }), ip);
  afterEach(() => vi.useRealTimers());

  it("10 por hora, sem afetar outras ligações", async () => {
    for (let i = 0; i < 10; i++) expect((await signup()).status).toBe(201);
    const refused = await signup();
    expect(refused.status).toBe(429);
    expect(code(refused)).toBe("RATE_LIMITED");
    expect((await signup("203.0.113.51")).status).toBe(201);
    expect(events().some((event) => event.event === "signup_limit" && event.reason === "hour")).toBe(true);
  });

  it("30 por dia, e no dia seguinte volta a poder", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    for (let hour = 0; hour < 3; hour++) {
      for (let i = 0; i < 10; i++) expect((await signup()).status).toBe(201);
      vi.setSystemTime(Date.now() + 61 * 60_000);
    }
    expect((await signup()).status).toBe(429);
    expect(events().some((event) => event.event === "signup_limit" && event.reason === "day")).toBe(true);
    vi.setSystemTime(Date.now() + 24 * 60 * 60_000);
    expect((await signup()).status).toBe(201);
  });

  it("pedidos simultâneos não passam do limite", async () => {
    const statuses = (await Promise.all(Array.from({ length: 20 }, () => signup()))).map((response) => response.status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(10);
    expect(await prisma.user.count()).toBe(10);
  });

  it("tentativas que não criam conta não gastam lugares", async () => {
    const taken = (await createUser()).user.email;
    for (let i = 0; i < 4; i++) {
      expect((await signup(IP, { email: taken })).status).toBe(409);
      expect((await signup(IP, { turnstileToken: "inventado" })).status).toBe(403);
      expect((await signup(IP, { password: "12345678" })).status).toBe(400);
    }
    for (let i = 0; i < 10; i++) expect((await signup()).status).toBe(201);
  });

  it("dois cadastros simultâneos com o mesmo e-mail só gastam um lugar", async () => {
    const email = newEmail();
    const statuses = (await Promise.all([signup(IP, { email }), signup(IP, { email })])).map((response) => response.status).sort();
    expect(statuses).toEqual([201, 409]);
    for (let i = 0; i < 9; i++) expect((await signup()).status).toBe(201);
    expect((await signup()).status).toBe(429);
  });

  it("trocar de endereço dentro do mesmo /64 de IPv6 não contorna o limite", async () => {
    for (let i = 0; i < 10; i++) expect((await signup(`2001:db8:1:2::${i + 1}`)).status).toBe(201);
    expect((await signup("2001:db8:1:2:ffff::1")).status).toBe(429);
    expect((await signup("2001:db8:1:3::1")).status).toBe(201);
  });

  it("sem IP conhecido, ou com o de um proxy interno, ninguém é bloqueado", async () => {
    for (let i = 0; i < 11; i++) expect((await signup("")).status).toBe(201);
    for (let i = 0; i < 11; i++) expect((await signup("10.0.0.5")).status).toBe(201);
  });

  it("as contas criadas com o Google contam para o mesmo limite; entrar não conta", async () => {
    const google = (mode: string) => dashboard("/auth/google", { code: "c", redirectUri: "http://localhost:3001/api/auth/google/callback", mode, ...SPACE });
    for (let i = 0; i < 9; i++) await signup();
    googleEmail = newEmail();
    expect((await google("register")).status).toBe(200);
    expect((await google("login")).status).toBe(200);
    googleEmail = newEmail();
    expect(code(await google("register"))).toBe("RATE_LIMITED");
  });
});

describe("segredos e registo", () => {
  it("o registo não leva o token, o segredo nem o e-mail, e a insistência dá o alerta", async () => {
    const email = newEmail();
    for (let i = 0; i < 20; i++) await dashboard("/auth/register", { ...account({ turnstileToken: "token-inventado" }), email: `${i}${email}` });
    const all = lines.join("\n");
    expect(events().filter((event) => event.event === "turnstile_failed")).toHaveLength(20);
    expect(events().some((event) => event.event === "suspicious_activity")).toBe(true);
    for (const secret of [SECRET, "token-inventado", email, PASSWORD]) expect(all).not.toContain(secret);
  });

  it("a web só conhece a chave pública e usa as ações que a API espera", () => {
    const web = resolve(__dirname, "../../../web");
    const widget = readFileSync(resolve(web, "components/auth/Turnstile.tsx"), "utf8");
    expect(widget).toContain("NEXT_PUBLIC_TURNSTILE_SITE_KEY");
    expect(widget).not.toContain("TURNSTILE_SECRET_KEY");
    for (const [page, usage] of [["cadastro", 'action="register"'], ["login", 'useTurnstile("login")'], ["verificar-email", 'useTurnstile("resend-verification")']]) {
      expect(readFileSync(resolve(web, `app/(auth)/${page}/page.tsx`), "utf8")).toContain(usage);
    }
  });
});
