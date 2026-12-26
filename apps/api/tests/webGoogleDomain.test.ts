import { afterEach, describe, expect, it } from "vitest";
import { canonicalGoogleStart } from "../../web/lib/google-oauth";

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
});
