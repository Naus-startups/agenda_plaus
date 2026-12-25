/*
 * Where the Prisma CLI applies migrations. DIRECT_URL is only another road to the database
 * the API uses (Neon's address without the pooler, which can't hold migration locks). If it
 * names a different database, the API would start against one that was never migrated, so it
 * is ignored and the address is derived from DATABASE_URL.
 */
function direct(url: URL): URL {
  const result = new URL(url);
  if (result.hostname.endsWith(".neon.tech")) result.hostname = result.hostname.replace("-pooler.", ".");
  return result;
}

export function migrationUrl(databaseUrl: string | undefined, directUrl: string | undefined): string | undefined {
  if (!databaseUrl) return directUrl || undefined;
  if (!URL.canParse(databaseUrl)) return directUrl || databaseUrl;

  const target = direct(new URL(databaseUrl));
  if (directUrl && URL.canParse(directUrl)) {
    const given = direct(new URL(directUrl));
    if (given.host === target.host && given.pathname === target.pathname) return directUrl;
    console.warn("[prisma] DIRECT_URL aponta para uma base diferente de DATABASE_URL: foi ignorado.");
  }
  return target.toString();
}
