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
export const PUBLIC_PATHS = [
  "/",
  "/perguntas-frequentes",
  "/app-do-cliente",
  "/sobre",
  "/login",
  "/cadastro",
  "/termos",
  "/termos/privacidade",
] as const;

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
export const SITE_TAGLINE = "Organize hoje. Avance amanhã.";
export const SITE_TITLE = "Agenda+ — Gestão inteligente de agendamentos para negócios";

// A empresa que faz e publica o Agenda+. Escreve-se sempre "NAUS Digital".
export const COMPANY_NAME = "NAUS Digital";
export const COMPANY_EMAIL = "naus.digital.ao@gmail.com";

// O posicionamento oficial e a descrição única do produto (Schema.org, manifest).
export const SITE_POSITIONING = "Gestão inteligente de agendamentos para negócios que querem crescer.";
export const SITE_AUDIENCE =
  "Salões de beleza, barbearias, spas, estúdios de estética, tatuagem e outros negócios que trabalham por marcação.";
export const PRODUCT_DESCRIPTION =
  "O Agenda+ é uma plataforma de gestão inteligente de agendamentos para negócios que querem crescer: a agenda, os clientes, os serviços, a equipa e os pagamentos do espaço num só lugar. Serve salões de beleza, barbearias, spas, estúdios de estética, tatuagem e outros negócios que trabalham por marcação em Angola.";

/*
 * O instalador Android (APK) da app Agenda+ dos clientes (onde marcam), não do painel.
 * Por omissão é o artefacto da build "preview" do EAS (7a6e1448…, 27/12/2026), que o EAS apaga a
 * 10/01/2027: antes disso, passar o ficheiro para um sítio permanente. Com ~103 MB não
 * cabe no repositório (o GitHub recusa ficheiros acima de 100 MB). Numa build nova, trocar este
 * link ou definir NEXT_PUBLIC_ANDROID_APK_URL na Vercel.
 * Aparece na barra das páginas públicas, na secção "A app do cliente" e em /app-do-cliente.
 */
export const ANDROID_APK_URL =
  process.env.NEXT_PUBLIC_ANDROID_APK_URL ||
  "https://expo.dev/artifacts/eas/wshmbudw2SW9UjT7y1hDjm9umo8aCNkWQBE3zVQJwHg.apk";

/*
 * As funcionalidades do painel, para a secção "Funcionalidades" da página inicial e para o
 * featureList do JSON-LD. A app do cliente já se instala pelo APK (secção "A app do cliente" e
 * botão na barra), mas ainda não está nas lojas. Enquanto CLIENT_APP_LAUNCHED for false, o site
 * não fala da fidelização (pontos e recompensas de quem tem conta na app) nem da galeria
 * (mostrada na página do espaço na app).
 */
const CLIENT_APP_LAUNCHED = false;

const FEATURES: { title: string; text: string; needsClientApp?: boolean }[] = [
  {
    title: "Agenda",
    text: "O dia num relance: o próximo atendimento, o que está confirmado e o que ainda aguarda resposta.",
  },
  { title: "Clientes", text: "Todos os clientes num só lugar, com os contactos e as visitas de cada um." },
  { title: "Serviços", text: "O catálogo do espaço, com o preço e a duração de cada serviço." },
  { title: "Equipa", text: "Uma conta para cada profissional do espaço, com o acesso gerido pelo dono." },
  { title: "Pagamentos", text: "Cada pagamento ligado à sua marcação, com recibo pronto a partilhar." },
  { title: "Financeiro", text: "A receita do mês, comparada com a do mês anterior." },
  { title: "Fidelização", needsClientApp: true, text: "Pontos, recompensas e promoções para quem volta." },
  { title: "Galeria", needsClientApp: true, text: "As fotografias do seu trabalho, na página do seu espaço." },
];

export const VISIBLE_FEATURES = FEATURES.filter((feature) => CLIENT_APP_LAUNCHED || !feature.needsClientApp);

export const SITE_DESCRIPTION =
  "Agenda+, gestão inteligente de agendamentos para salões, barbearias, spas e estética em Angola: agenda, clientes, equipa e pagamentos num só lugar.";

/*
 * Título, descrição, endereço canónico e cartões de partilha (WhatsApp, Facebook, X) de uma
 * página pública. O openGraph de uma página substitui o do layout por inteiro, incluindo a
 * imagem gerada pelo app/opengraph-image.tsx, por isso vai tudo aqui, imagem incluída (o mesmo
 * endereço, tamanho, tipo e alt que esse ficheiro exporta).
 */
const SHARE_IMAGE = {
  url: "/opengraph-image",
  type: "image/png",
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

// Endereço absoluto e canónico de uma página pública: a inicial é o próprio domínio, sem "/".
export function absoluteUrl(path: (typeof PUBLIC_PATHS)[number]) {
  return path === "/" ? SITE_URL : `${SITE_URL}${path}`;
}

/*
 * Última alteração relevante de cada página (sitemap.xml e dateModified do JSON-LD): a data do
 * commit que mudou o texto do conteúdo principal. Estilos, links de navegação, o rodapé do
 * copyright e os metadados não contam. Não é a data do deploy: atualizar à mão.
 */
export const PAGE_LAST_MODIFIED: Record<(typeof PUBLIC_PATHS)[number], string> = {
  "/": "2026-12-14", // definição do produto e perguntas frequentes
  "/perguntas-frequentes": "2026-12-14", // novos temas: pagamentos, app do cliente, equipa, dados e conta
  "/app-do-cliente": "2026-12-14", // download do APK
  "/sobre": "2026-12-15", // nova página institucional da NAUS Digital
  "/login": "2026-10-31", // 57e7950: novo ecrã de entrada (AuthShell)
  "/cadastro": "2026-10-31", // 57e7950: novo ecrã de registo (AuthShell)
  "/termos": "2026-12-14", // a empresa passa a chamar-se sempre "NAUS Digital"
  "/termos/privacidade": "2026-12-14", // a empresa passa a chamar-se sempre "NAUS Digital"
};

/*
 * Dados estruturados (Schema.org, JSON-LD): a NAUS Digital (Organization) cria e publica o
 * Agenda+ (SoftwareApplication) e o site, e é dona da marca Agenda+ (Brand, com o slogan e o
 * ícone: o slogan não cabe no SoftwareApplication, que não tem essa propriedade). A ligação vai
 * nos dois sentidos: o produto aponta para a empresa (creator, publisher, provider) e a empresa
 * para a marca (brand). O SoftwareApplication é o painel no browser, e a oferta gratuita
 * (offers, preço 0) é a desse painel, não a da app do cliente. Só o que é verdade hoje: sem
 * planos pagos, avaliações, morada, NIF, logótipo da empresa, lojas de apps nem perfis sociais
 * por confirmar.
 */
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const BRAND_ID = `${SITE_URL}/#brand`;
export const SOFTWARE_ID = `${SITE_URL}/#software`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

const ICON_URL = `${SITE_URL}/icon-512.png`;

export const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": ORGANIZATION_ID,
      name: COMPANY_NAME,
      email: COMPANY_EMAIL,
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: COMPANY_EMAIL,
        availableLanguage: "pt",
      },
      areaServed: { "@type": "Country", name: "Angola" },
      brand: { "@id": BRAND_ID },
    },
    {
      "@type": "Brand",
      "@id": BRAND_ID,
      name: SITE_NAME,
      slogan: SITE_TAGLINE,
      logo: ICON_URL,
    },
    {
      "@type": "SoftwareApplication",
      "@id": SOFTWARE_ID,
      name: SITE_NAME,
      url: SITE_URL,
      description: PRODUCT_DESCRIPTION,
      image: ICON_URL,
      // O painel no browser; a app do cliente (Android) instala-se pelo APK, fora das lojas.
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "pt-AO",
      countriesSupported: "AO",
      audience: { "@type": "BusinessAudience", audienceType: SITE_AUDIENCE },
      featureList: VISIBLE_FEATURES.map(({ title, text }) => `${title} — ${text}`),
      offers: { "@type": "Offer", price: 0, priceCurrency: "AOA" },
      creator: { "@id": ORGANIZATION_ID },
      publisher: { "@id": ORGANIZATION_ID },
      provider: { "@id": ORGANIZATION_ID },
    },
    {
      "@type": "WebSite",
      "@id": WEBSITE_ID,
      name: SITE_NAME,
      url: SITE_URL,
      inLanguage: "pt-AO",
      publisher: { "@id": ORGANIZATION_ID },
      about: { "@id": SOFTWARE_ID },
    },
  ],
};

// Nome de cada nível no BreadcrumbList; a última posição usa o nome da própria página.
const BREADCRUMB_NAMES: Partial<Record<(typeof PUBLIC_PATHS)[number], string>> = {
  "/": "Início",
  "/termos": "Termos de Utilização",
};

/*
 * WebPage de uma página pública, ligado ao site e ao Agenda+ pelos @id do SITE_JSON_LD (que o
 * layout põe em todas as páginas). Fora da inicial leva também o BreadcrumbList, um nível por
 * segmento do endereço: /termos/privacidade → Início › Termos de Utilização › Política de Privacidade.
 * `extra` acrescenta ao WebPage (ex.: @type FAQPage e mainEntity na página de perguntas).
 */
export function pageJsonLd(
  path: (typeof PUBLIC_PATHS)[number],
  name: string,
  description: string,
  extra: Record<string, unknown> = {},
) {
  const url = absoluteUrl(path);
  const pageId = `${path === "/" ? `${SITE_URL}/` : url}#webpage`;
  const breadcrumbId = `${url}#breadcrumb`;

  const webPage = {
    "@type": "WebPage",
    "@id": pageId,
    url,
    name,
    description,
    inLanguage: "pt-AO",
    dateModified: PAGE_LAST_MODIFIED[path],
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": SOFTWARE_ID },
    ...(path === "/" ? {} : { breadcrumb: { "@id": breadcrumbId } }),
    ...extra,
  };

  if (path === "/") return { "@context": "https://schema.org", ...webPage };

  const segments = path.split("/").filter(Boolean);
  const trail = ["/", ...segments.map((_, i) => `/${segments.slice(0, i + 1).join("/")}`)] as (typeof PUBLIC_PATHS)[number][];

  return {
    "@context": "https://schema.org",
    "@graph": [
      webPage,
      {
        "@type": "BreadcrumbList",
        "@id": breadcrumbId,
        itemListElement: trail.map((crumb, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: crumb === path ? name : BREADCRUMB_NAMES[crumb],
          item: absoluteUrl(crumb),
        })),
      },
    ],
  };
}

/*
 * Uma pergunta frequente: a resposta é texto simples porque vai igual para o FAQPage do
 * JSON-LD; a ligação, se houver, fica à parte e só aparece na página.
 */
export type FaqItem = { question: string; answer: string; link?: { href: string; label: string } };

// O preço, igual na página inicial e em /perguntas-frequentes. Fala do painel para negócios,
// não da app do cliente.
export const PRICE_FAQ: FaqItem = {
  question: `Quanto custa o ${SITE_NAME}?`,
  answer: `O ${SITE_NAME} é gratuito. Os negócios podem criar a sua conta e utilizar o painel de gestão sem pagar.`,
  link: { href: "/cadastro", label: "Criar conta" },
};

// Os pagamentos, igual na página inicial e em /perguntas-frequentes. O espaço regista o que
// recebeu (ReceivePayment.tsx, paymentsService.receivePayment): a marcação tem de estar
// confirmada e ser do dia; transferência e Multicaixa Express exigem o comprovativo, e o mesmo
// ficheiro não serve para dois pagamentos. Não dizer quem envia o comprovativo ao espaço.
export const PAYMENTS_FAQ: FaqItem = {
  question: "Como se registam os pagamentos e os recibos?",
  answer:
    "No painel, no dia da marcação: depois de a marcação estar confirmada, o espaço regista o pagamento recebido em dinheiro, cartão, transferência ou Multicaixa Express, e a marcação fica concluída. Na transferência e no Multicaixa Express é obrigatório anexar o comprovativo, em imagem ou PDF, e o mesmo comprovativo não pode ser usado em dois pagamentos. Cada pagamento fica ligado à sua marcação, com um recibo pronto a imprimir ou a guardar em PDF.",
  link: { href: "/perguntas-frequentes#pagamentos", label: "Mais sobre pagamentos" },
};

// As perguntas no formato do Schema.org (mainEntity de um FAQPage).
export function faqEntities(items: FaqItem[]) {
  return items.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  }));
}

// JSON.stringify não escapa "<": sem isto, um "</script>" no texto fecharia a tag.
export function jsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
