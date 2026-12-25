import { afterEach, describe, expect, it, vi } from "vitest";
import { migrationUrl } from "../prisma/migrationUrl";

const pooled = "postgresql://u:p@ep-a-pooler.c-5.us-east-2.aws.neon.tech/neondb?sslmode=require";
const direct = "postgresql://u:p@ep-a.c-5.us-east-2.aws.neon.tech/neondb?sslmode=require";
const other = "postgresql://u:p@ep-b.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require";

afterEach(() => vi.restoreAllMocks());

describe("migrationUrl", () => {
  it("usa DIRECT_URL quando é a mesma base", () => {
    expect(migrationUrl(pooled, direct)).toBe(direct);
  });
  it("ignora um DIRECT_URL de outra base e avisa, sem mostrar credenciais", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(migrationUrl(pooled, other)).toBe(direct);
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0])).not.toContain("u:p");
  });
  it("sem DIRECT_URL, tira o pooler do endereço do Neon e não mexe nos outros", () => {
    expect(migrationUrl(pooled, undefined)).toBe(direct);
    expect(migrationUrl("postgresql://a:b@db:5432/agenda", "")).toBe("postgresql://a:b@db:5432/agenda");
  });
  it("sem nenhuma variável não falha (prisma generate)", () => {
    expect(migrationUrl(undefined, undefined)).toBeUndefined();
  });
});
