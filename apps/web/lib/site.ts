// Domínio oficial: o que o Google indexa e o que vai no sitemap.xml.
const OFFICIAL_SITE_URL = "https://www.agendaplus.online";

/*
 * Endereço público do site (sem "/" no fim): base dos metadados, do robots.txt e do sitemap.xml.
 * Separado do NEXT_APP_URL de propósito: esse fixa o redirect do login com Google e ainda aponta
 * para o domínio da Vercel; usá-lo aqui punha URLs desse domínio no sitemap ("URL não permitida").
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NODE_ENV === "production" ? OFFICIAL_SITE_URL : "http://localhost:3001")
).replace(/\/$/, "");

// As páginas que os motores de busca devem indexar (vão para o sitemap.xml).
export const PUBLIC_PATHS = ["/login", "/cadastro", "/termos", "/termos/privacidade"] as const;

// O painel privado (a mesma lista do proxy.ts) e a API: fora do robots.txt.
export const PRIVATE_PATHS = [
  "/api/",
  "/dashboard",
  "/appointments",
  "/clientes",
  "/configuracoes",
  "/equipe",
  "/fidelizacao",
  "/financeiro",
  "/galeria",
  "/pagamentos",
  "/services",
] as const;

export const SITE_NAME = "agenda+";

/*
 * Título, descrição, endereço canónico e cartões de partilha (WhatsApp, Facebook, X) de uma
 * página pública. O openGraph de uma página substitui o do layout por inteiro, incluindo a
 * imagem do app/opengraph-image.png, por isso vai tudo aqui, imagem incluída.
 */
const SHARE_IMAGE = {
  url: "/opengraph-image.png",
  width: 1200,
  height: 630,
  alt: "Agenda+ — organize hoje. avance amanhã.",
};

export function pageMetadata(path: (typeof PUBLIC_PATHS)[number], title: string, description: string) {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website" as const,
      siteName: SITE_NAME,
      locale: "pt_PT",
      url: path,
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image" as const,
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [SHARE_IMAGE],
    },
  };
}
