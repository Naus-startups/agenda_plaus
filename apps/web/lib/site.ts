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
export const PUBLIC_PATHS = ["/", "/login", "/cadastro", "/termos", "/termos/privacidade"] as const;

/*
 * Uma regra por área, para o robots.txt e os cabeçalhos não se contradizerem:
 * - API_PATH: bloqueada no robots.txt (nem se rastreia). Não leva noindex, que o Google
 *   nunca chegaria a ler.
 * - PRIVATE_PATHS (o painel, a mesma lista do proxy.ts): o Google pode pedi-las, e é assim
 *   que lê o "X-Robots-Tag: noindex" (next.config.ts). Sem sessão só recebe o redirect para
 *   o /login, por isso nunca vê dados.
 */
export const API_PATH = "/api/";

export const PRIVATE_PATHS = [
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

// A identidade verbal num só sítio: o nome escreve-se sempre "Agenda+".
export const SITE_NAME = "Agenda+";
export const SITE_TAGLINE = "Menos complexidade. Mais possibilidades.";
export const SITE_TITLE = "Agenda+ — Gestão Inteligente de Negócios e Agendamentos";
/*
 * O instalador Android (APK) da app Agenda+ dos clientes (onde marcam), não do painel.
 * Por omissão é o artefacto da build "preview" do EAS (2fc4a030…, 03/12/2026): com ~103 MB não
 * cabe no repositório (o GitHub recusa ficheiros acima de 100 MB). Numa build nova, trocar este
 * link ou definir NEXT_PUBLIC_ANDROID_APK_URL na Vercel.
 */
export const ANDROID_APK_URL =
  process.env.NEXT_PUBLIC_ANDROID_APK_URL ||
  "https://expo.dev/artifacts/eas/LKtkm_79XY1rDy9WbNZJT_olt72pXdP7xW2890GO2kU.apk";

export const SITE_DESCRIPTION =
  "Simplifique a gestão do seu negócio com o Agenda+. Uma plataforma inteligente para gerir agendamentos, clientes, serviços e operações num único espaço.";

/*
 * Título, descrição, endereço canónico e cartões de partilha (WhatsApp, Facebook, X) de uma
 * página pública. O openGraph de uma página substitui o do layout por inteiro, incluindo a
 * imagem do app/opengraph-image.png, por isso vai tudo aqui, imagem incluída.
 */
const SHARE_IMAGE = {
  url: "/opengraph-image.png",
  width: 1200,
  height: 630,
  alt: `${SITE_NAME} — ${SITE_TAGLINE}`,
};

export function pageMetadata(path: (typeof PUBLIC_PATHS)[number], title: string, description: string) {
  // A página inicial já leva a marca no título; as outras ficam "Entrar | Agenda+".
  const fullTitle = path === "/" ? title : `${title} | ${SITE_NAME}`;
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website" as const,
      siteName: SITE_NAME,
      locale: "pt_PT",
      url: path,
      title: fullTitle,
      description,
      images: [SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image" as const,
      title: fullTitle,
      description,
      images: [SHARE_IMAGE],
    },
  };
}

/*
 * Dados estruturados (Schema.org, JSON-LD): dizem ao Google quem publica o site e o que é o
 * Agenda+. Só o que é verdade hoje: sem preços, avaliações nem lojas de apps.
 */
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;

export const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": ORGANIZATION_ID,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/icon-512.png`,
      slogan: SITE_TAGLINE,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      inLanguage: "pt-AO",
      publisher: { "@id": ORGANIZATION_ID },
    },
  ],
};

// JSON.stringify não escapa "<": sem isto, um "</script>" no texto fecharia a tag.
export function jsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
