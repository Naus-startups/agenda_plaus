import type { MetadataRoute } from "next";
import { PRIVATE_PATHS, SITE_URL } from "@/lib/site";

/*
 * Bloqueia o painel e a /api e deixa o resto aberto: as páginas públicas (as do sitemap) e
 * os ficheiros de /_next, que o Google precisa de descarregar para desenhar essas páginas.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [...PRIVATE_PATHS],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
