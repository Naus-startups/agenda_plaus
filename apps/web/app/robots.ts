import type { MetadataRoute } from "next";
import { API_PATH, SITE_URL } from "@/lib/site";

/*
 * Só a /api fica fechada ao rastreamento. O painel fica aberto de propósito: as páginas
 * respondem com "X-Robots-Tag: noindex" (next.config.ts), e o Google só cumpre um noindex
 * que consegue ler. Ver lib/site.ts (API_PATH, PRIVATE_PATHS).
 *
 * Os robôs dividem-se em três famílias, e só as duas primeiras dependem deste ficheiro:
 * - Pesquisa (SEARCH_CRAWLERS): indexam as páginas para os resultados e para as respostas que
 *   citam a fonte (Google, Bing/Copilot, ChatGPT Search, Perplexity, Claude, DuckDuckGo).
 *   Ficam sempre abertos: sem eles o Agenda+ não aparece nem é citado.
 * - Treino de modelos (TRAINING_CRAWLERS): abertos por decisão da NAUS Digital (dezembro de
 *   2026), para os modelos aprenderem o que é o Agenda+ e o poderem referir mesmo sem pesquisa.
 *   Fechar um deles é dar-lhe um grupo com "Disallow: /"; não muda a pesquisa.
 *   O Google-Extended e o Applebot-Extended (TRAINING_TOKENS) não são robôs nem pedem páginas:
 *   são marcas que o Googlebot e o Applebot leem para saber se o que rastreiam pode treinar o
 *   Gemini e os modelos da Apple. Ficam com "Allow: /" explícito, pela mesma decisão.
 * - Pedidos de um utilizador (ChatGPT-User, Perplexity-User, Claude-User): abrem uma página
 *   porque alguém a pediu numa conversa, não rastreiam o site. Ficam no grupo "*".
 */
const SEARCH_CRAWLERS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "PerplexityBot",
  "Claude-SearchBot",
  "DuckAssistBot",
];

const TRAINING_CRAWLERS = ["GPTBot", "ClaudeBot", "CCBot"];

const TRAINING_TOKENS = ["Google-Extended", "Applebot-Extended"];

export default function robots(): MetadataRoute.Robots {
  return {
    // Um robô com grupo próprio ignora o "*": cada grupo repete o bloqueio da /api.
    rules: [
      {
        userAgent: SEARCH_CRAWLERS,
        disallow: [API_PATH],
      },
      {
        userAgent: TRAINING_CRAWLERS,
        disallow: [API_PATH],
      },
      {
        // Só o Google e a Apple leem estas marcas, e ambos aplicam a regra mais específica:
        // o "Allow: /" não reabre a /api.
        userAgent: TRAINING_TOKENS,
        allow: ["/"],
        disallow: [API_PATH],
      },
      {
        userAgent: "*",
        // Sem "Allow: /": tudo o que não está bloqueado já é permitido, e com ele os leitores que
        // aplicam a primeira regra (e não a mais específica, como o Google) deixavam passar a /api.
        disallow: [API_PATH],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
