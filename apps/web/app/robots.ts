import type { MetadataRoute } from "next";
import { API_PATH, SITE_URL } from "@/lib/site";

/*
 * Só a /api fica fechada ao rastreamento. O painel fica aberto de propósito: as páginas
 * respondem com "X-Robots-Tag: noindex" (next.config.ts), e o Google só cumpre um noindex
 * que consegue ler. Ver lib/site.ts (API_PATH, PRIVATE_PATHS).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      // Sem "Allow: /": tudo o que não está bloqueado já é permitido, e com ele os leitores que
      // aplicam a primeira regra (e não a mais específica, como o Google) deixavam passar a /api.
      disallow: [API_PATH],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
