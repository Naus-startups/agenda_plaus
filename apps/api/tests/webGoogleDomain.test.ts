import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "dotenv";
import { afterEach, describe, expect, it } from "vitest";
import { canonicalGoogleStart, googleRedirectUri } from "../../web/lib/google-oauth";
import { env } from "../src/config/env";
import { authService } from "../src/modules/auth/auth.service";

// O login com Google tem de começar no domínio a que a Google volta: é lá que fica o cookie.

const VERCEL = "https://agenda-plaus-isbs.vercel.app";
const OFFICIAL = "https://www.agendaplus.online";
const start = (origin: string, query: string) => canonicalGoogleStart(`${origin}/api/auth/google?${query}`, new URL(origin).host);

afterEach(() => {
  delete process.env.NEXT_APP_URL;
});

describe("domínio do login com Google", () => {
  it("quem começa noutro domínio é levado para o configurado, sem perder o que escolheu", () => {
    for (const [configured, other] of [[VERCEL, OFFICIAL], [OFFICIAL, VERCEL]]) {
      process.env.NEXT_APP_URL = configured;
      const target = start(other, "mode=register&company=Barbearia%20%26%20Filhos&category=Barbearia&terms=accepted")!;
      expect(target.origin).toBe(configured);
      expect(target.pathname).toBe("/api/auth/google");
      expect(Object.fromEntries(target.searchParams)).toEqual({ mode: "register", company: "Barbearia & Filhos", category: "Barbearia", terms: "accepted", canonical: "1" });
      // Já no domínio certo, segue para a Google.
      expect(canonicalGoogleStart(target.toString(), target.host)).toBeNull();
    }
  });

  it("nunca entra em ciclo nem sai do domínio configurado", () => {
    process.env.NEXT_APP_URL = VERCEL;
    expect(canonicalGoogleStart(`${OFFICIAL}/api/auth/google?mode=login&canonical=1`, "www.agendaplus.online")).toBeNull();
    expect(canonicalGoogleStart(`${OFFICIAL}//atacante.example/x?mode=login`, "www.agendaplus.online")!.origin).toBe(VERCEL);
  });

  it("sem NEXT_APP_URL, ou já no domínio certo, nada muda", () => {
    expect(start("http://localhost:3001", "mode=login")).toBeNull();
    process.env.NEXT_APP_URL = `${VERCEL}/`;
    expect(start(VERCEL, "mode=login")).toBeNull();
  });

  it("em produção a Google volta ao domínio oficial, comece-se onde se começar", () => {
    process.env.NEXT_APP_URL = parse(readFileSync(path.resolve(__dirname, "../../web/.env.production"))).NEXT_APP_URL;
    for (const origin of [OFFICIAL, VERCEL]) {
      const request = { nextUrl: new URL(`${origin}/api/auth/google`) } as unknown as Parameters<typeof googleRedirectUri>[0];
      expect(googleRedirectUri(request)).toBe(`${OFFICIAL}/api/auth/google/callback`);
    }
    expect(start(OFFICIAL, "mode=login")).toBeNull();
    expect(start(VERCEL, "mode=login")!.origin).toBe(OFFICIAL);
  });
});

describe("a API aceita o retorno no domínio oficial", () => {
  const before = { WEB_URL: env.WEB_URL, CORS_ORIGINS: env.CORS_ORIGINS };
  const callback = (origin: string) => `${origin}/api/auth/google/callback`;
  const redirectOf = (origin: string) => new URL(authService.googleAuthorizationUrl(callback(origin), "s".repeat(32))).searchParams.get("redirect_uri");

  afterEach(() => {
    Object.assign(env, before);
  });

  it("com WEB_URL oficial e a Vercel em CORS_ORIGINS, durante a transição valem os dois", () => {
    Object.assign(env, { WEB_URL: OFFICIAL, CORS_ORIGINS: VERCEL });
    expect(redirectOf(OFFICIAL)).toBe(callback(OFFICIAL));
    expect(redirectOf(VERCEL)).toBe(callback(VERCEL));
    expect(() => redirectOf("https://www.agendaplus.online.atacante.example")).toThrow();
  });

  it("só com a Vercel configurada, o domínio oficial é recusado", () => {
    Object.assign(env, { WEB_URL: VERCEL, CORS_ORIGINS: undefined });
    expect(() => redirectOf(OFFICIAL)).toThrow();
  });
});
