import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { BUSINESS_CATEGORIES } from "@slotix/types";
import { BrandIcon, BrandLogo } from "@/components/brand/BrandLogo";
import { categoryImage } from "@/lib/category-images";
import {
  COMPANY_EMAIL,
  COMPANY_NAME,
  PRODUCT_DESCRIPTION,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  SITE_TITLE,
  SITE_URL,
  jsonLd,
  pageJsonLd,
  pageMetadata,
} from "@/lib/site";

/*
 * A apresentação pública do Agenda+. Estática e sem JavaScript próprio: abre depressa e o
 * Google lê tudo à primeira. Quem já tem sessão nem a vê, o proxy.ts manda-o para o painel.
 * Só fala do que o produto já faz; ao acrescentar uma secção, confirmar que existe no painel.
 *
 * O desenho segue a linguagem das páginas de produto da Apple: títulos grandes sem etiquetas
 * por cima, pouco texto, superfícies brancas, cinza-claras e pretas, e o azul só nos links.
 * As cores vêm de .landing (globals.css).
 */
export const metadata: Metadata = pageMetadata("/", SITE_TITLE, SITE_DESCRIPTION);

const PAGE_JSON_LD = pageJsonLd("/", SITE_TITLE, SITE_DESCRIPTION);

/*
 * A app do cliente ainda está em testes (build interna, fora das lojas): a secção "A app do
 * cliente" apresenta-a como tal, sem link para o APK. Enquanto for false, a página também não
 * fala da fidelização (pontos e recompensas de quem tem conta na app) nem da galeria (mostrada
 * na página do espaço na app).
 */
const CLIENT_APP_LAUNCHED = false;

const FEATURES: { title: string; text: string; needsClientApp?: boolean }[] = [
  {
    title: "Agenda",
    text: "O dia num relance: o próximo atendimento, o que está confirmado e o que ainda aguarda resposta.",
  },
  { title: "Clientes", text: "Todos os clientes num só lugar, com os contactos e as visitas de cada um." },
  { title: "Serviços", text: "O catálogo do espaço, com o preço e a duração de cada serviço." },
  { title: "Equipa", text: "Os profissionais do espaço e o que cada um pode ver e fazer." },
  { title: "Pagamentos", text: "Cada pagamento ligado à sua marcação, com recibo pronto a partilhar." },
  { title: "Financeiro", text: "A receita do mês, comparada com a do mês anterior." },
  { title: "Fidelização", needsClientApp: true, text: "Pontos, recompensas e promoções para quem volta." },
  { title: "Galeria", needsClientApp: true, text: "As fotografias do seu trabalho, na página do seu espaço." },
];

const VISIBLE_FEATURES = FEATURES.filter((feature) => CLIENT_APP_LAUNCHED || !feature.needsClientApp);

// "a, b e c", como se escreve uma enumeração em português.
function joinPt(items: string[]) {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

/*
 * Perguntas frequentes: as respostas que um motor de busca ou um assistente pode citar. Só
 * factos confirmados no produto (sem preços, métodos de pagamento nem lojas de apps). O mesmo
 * texto vai para o FAQPage do JSON-LD, por isso a resposta é texto simples e a ligação fica à parte.
 */
const FAQS: { question: string; answer: string; link?: { href: string; label: string } }[] = [
  {
    question: `O que é o ${SITE_NAME}?`,
    answer: PRODUCT_DESCRIPTION,
    link: { href: "#funcionalidades", label: "Ver as funcionalidades" },
  },
  {
    question: "Para que tipos de negócios serve?",
    // As mesmas categorias de BUSINESS_CATEGORIES (secção "Para quem").
    answer:
      "Para negócios que trabalham por marcação: barbearias, salões de beleza, estúdios de nails, spas, estética, tranças, maquilhagem, pestanas e sobrancelhas, depilação, massagens, tatuagem e piercing, e pet shops.",
    link: { href: "#para-quem", label: "Ver para quem é" },
  },
  {
    question: "Como funciona a plataforma?",
    answer:
      "Cria a conta do seu espaço e regista os serviços, com o preço e a duração de cada um, a equipa e o horário de funcionamento. A partir daí, cada marcação entra na agenda e acompanha-se até ao fim: confirmada, concluída e paga, com recibo.",
    link: { href: "/cadastro", label: "Criar conta" },
  },
  {
    question: `O ${SITE_NAME} funciona em Angola?`,
    // Valores em AOA (Intl, "Kz") nos serviços, pagamentos e financeiro; APP_TIMEZONE é Africa/Luanda.
    answer: `Sim. O ${SITE_NAME} está preparado para negócios em Angola e suporta valores em kwanzas (Kz/AOA), além de utilizar o fuso horário de Luanda. A localização do espaço marca-se no mapa, com as províncias de Angola.`,
  },
  {
    question: "Como é que os clientes fazem marcações?",
    // A app do cliente é uma build interna: não dizer que está disponível ao público.
    answer:
      "O espaço regista no painel as marcações que recebe por telefone, por mensagem ou ao balcão. A app do cliente, onde cada cliente escolhe o serviço, o profissional, o dia e a hora, está em fase de testes para Android e ainda não está nas lojas; as marcações feitas por ela chegam à agenda a aguardar a confirmação do espaço.",
  },
  {
    question: "Que funcionalidades estão disponíveis?",
    answer: `O painel reúne ${joinPt(VISIBLE_FEATURES.map((feature) => feature.title.toLowerCase()))}. Cada pagamento fica ligado à sua marcação, com recibo, e o financeiro compara a receita do mês com a do mês anterior.`,
    link: { href: "#funcionalidades", label: "Ver as funcionalidades" },
  },
  {
    question: "É preciso instalar algum programa para gerir o negócio?",
    answer: "Não. O painel abre no navegador, no computador ou no telemóvel: basta entrar com a conta do seu espaço.",
    link: { href: "/login", label: "Entrar" },
  },
  {
    question: `Quem desenvolve e é responsável pelo ${SITE_NAME}?`,
    answer: `O ${SITE_NAME} é desenvolvido pela ${COMPANY_NAME}, a empresa responsável pela plataforma. Para qualquer dúvida, escreva para ${COMPANY_EMAIL}.`,
    link: { href: "/termos", label: "Termos de utilização" },
  },
];

// As mesmas perguntas e respostas da secção visível, ligadas à página inicial pelo @id.
const FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": `${SITE_URL}/#faq`,
  inLanguage: "pt-AO",
  isPartOf: { "@id": `${SITE_URL}/#webpage` },
  mainEntity: FAQS.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};

// Ilustração da agenda do dia (não é uma captura): nomes de exemplo, estados reais do painel.
const SAMPLE_DAY = [
  { time: "09:00", client: "Ana M.", service: "Tranças · 3 h", confirmed: true },
  { time: "10:30", client: "Carla S.", service: "Nails · 1 h", confirmed: true },
  { time: "12:00", client: "Joana P.", service: "Pestanas e sobrancelhas · 45 min", confirmed: false },
  { time: "14:30", client: "Rui T.", service: "Corte e barba · 40 min", confirmed: true },
];

// Largura e margens laterais de todas as secções: ocupa o ecrã sem as linhas ficarem longas.
const container = "mx-auto w-full max-w-[1280px] px-5 sm:px-8 lg:px-12";

// Os passos do cliente na app, do início à marcação na agenda do espaço.
const CLIENT_APP_STEPS = [
  "Encontra o seu espaço",
  "Escolhe o serviço e o profissional",
  "Escolhe o dia e a hora",
  "A marcação chega à sua agenda",
];

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--l-link)]";

// Botão principal: o azul só aparece aqui e nos links, como nas páginas da Apple.
const primaryButton = `inline-flex min-h-11 items-center justify-center rounded-full bg-[#0071e3] px-6 text-[17px] font-normal text-white transition-[background-color,transform] duration-150 hover:bg-[#0077ed] active:scale-[0.97] ${focusRing}`;

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={`group inline-flex items-center gap-0.5 text-[17px] text-[var(--l-link)] hover:underline underline-offset-4 ${focusRing} rounded-sm`}
    >
      {children}
      <ChevronRight aria-hidden="true" className="h-4 w-4" strokeWidth={2.25} />
    </Link>
  );
}

function DayPreview() {
  return (
    <div
      role="img"
      aria-label="Ilustração da agenda do dia no Agenda+, com quatro marcações e o respetivo estado."
      className="mx-auto w-full max-w-[720px] overflow-hidden rounded-[22px] bg-[var(--l-bg)] shadow-[0_30px_60px_-20px_rgb(0_0_0/0.22),0_0_0_1px_rgb(0_0_0/0.06)] dark:bg-[#1c1c1e] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.1)]"
    >
      <div className="flex items-end justify-between gap-4 px-5 pb-3 pt-6 sm:px-8 sm:pt-8">
        <p className="text-[28px] font-semibold tracking-[-0.02em]">Hoje</p>
        <p className="pb-1.5 text-[13px] text-[var(--l-muted)]">4 marcações</p>
      </div>

      <ul className="px-2 pb-3 sm:px-5 sm:pb-5">
        {SAMPLE_DAY.map((item) => (
          <li
            key={item.time}
            className="flex items-center gap-4 border-b border-[var(--l-hairline)]/60 px-3 py-3.5 last:border-b-0"
          >
            <span className="w-12 shrink-0 text-[15px] tabular-nums text-[var(--l-muted)]">{item.time}</span>
            <span
              aria-hidden="true"
              className={`h-10 w-[3px] shrink-0 rounded-full ${item.confirmed ? "bg-[#0071e3]" : "bg-[var(--l-hairline)]"}`}
            />
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-[17px] font-medium">{item.client}</span>
              <span className="block truncate text-[14px] text-[var(--l-muted)]">{item.service}</span>
            </span>
            <span className="hidden shrink-0 text-[13px] text-[var(--l-muted)] sm:inline">
              {item.confirmed ? "Confirmado" : "Aguarda resposta"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Home() {
  return (
    // data-no-translate: os textos desta página ainda não estão em lib/i18n/en.ts. Sem isto, quem
    // escolheu inglês no login via-a meio traduzida. Tirar quando as traduções existirem.
    <div data-no-translate className="landing flex min-h-screen flex-col antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(PAGE_JSON_LD) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(FAQ_JSON_LD) }} />

      {/* Barra translúcida: o conteúdo passa por baixo, desfocado. */}
      <header className="sticky top-0 z-40 bg-[color-mix(in_srgb,var(--l-bg)_80%,transparent)] backdrop-blur-xl backdrop-saturate-150">
        <nav aria-label="Principal" className={`${container} flex h-12 items-center justify-between gap-3`}>
          <Link href="/" aria-label={SITE_NAME} className={`rounded-md ${focusRing}`}>
            <BrandLogo size={24} plusClassName="text-[var(--l-link)]" />
          </Link>

          <div className="flex items-center gap-1 text-[13px] sm:gap-2">
            <a
              href="#funcionalidades"
              className={`hidden rounded-md px-3 py-2 opacity-80 transition-opacity hover:opacity-100 md:inline ${focusRing}`}
            >
              Funcionalidades
            </a>
            <a
              href="#para-quem"
              className={`hidden rounded-md px-3 py-2 opacity-80 transition-opacity hover:opacity-100 md:inline ${focusRing}`}
            >
              Para quem
            </a>
            <a
              href="#perguntas-frequentes"
              className={`hidden rounded-md px-3 py-2 opacity-80 transition-opacity hover:opacity-100 lg:inline ${focusRing}`}
            >
              Perguntas frequentes
            </a>
            <Link
              href="/login"
              className={`hidden rounded-md px-3 py-2 opacity-80 transition-opacity hover:opacity-100 min-[400px]:inline ${focusRing}`}
            >
              Entrar
            </Link>
            <Link
              href="/cadastro"
              className={`inline-flex h-8 items-center rounded-full bg-[#0071e3] px-3.5 text-white transition-colors hover:bg-[#0077ed] active:scale-[0.97] ${focusRing}`}
            >
              Criar conta
            </Link>
          </div>
        </nav>
      </header>

      <main className="flex-1">
        {/* ABERTURA: texto à esquerda e a agenda à direita em ecrãs largos; empilhado no telemóvel. */}
        <section className="overflow-hidden pb-20 pt-14 sm:pb-28 sm:pt-20 lg:pt-24">
          <div className={`${container} grid items-center gap-14 lg:grid-cols-[1.15fr_1fr] lg:gap-16`}>
            <div className="fade-up text-center lg:text-left">
              {/* Uma frase por linha; o texto inteiro continua no SITE_TAGLINE (metadados, logótipo). */}
              <h1 className="text-[clamp(40px,7vw,72px)] font-semibold leading-[1.05] tracking-[-0.035em] lg:text-[52px] xl:text-[60px]">
                {SITE_TAGLINE.split(". ").map((sentence, index, all) => (
                  <span key={sentence} className="block">
                    {index < all.length - 1 ? `${sentence}.` : sentence}
                  </span>
                ))}
              </h1>
              {/* A definição do produto (o posicionamento oficial, SITE_POSITIONING) logo à entrada. */}
              <p className="mx-auto mt-6 max-w-[560px] text-[19px] leading-[1.45] text-pretty text-[var(--l-muted)] sm:text-[21px] lg:mx-0">
                O {SITE_NAME} é uma plataforma de gestão inteligente de agendamentos para negócios que
                querem crescer: a agenda, os clientes, a equipa e os pagamentos do seu espaço, num só lugar.
              </p>
              <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-6 lg:justify-start">
                <Link href="/cadastro" className={primaryButton}>
                  Criar conta
                </Link>
                <TextLink href="#app-do-cliente">Conheça a app do cliente</TextLink>
              </div>
              <p className="mt-8 text-[14px] text-[var(--l-muted)]">
                Um produto {COMPANY_NAME}, para negócios em Angola.
              </p>
            </div>

            <div className="fade-up [animation-delay:120ms]">
              <DayPreview />
            </div>
          </div>
        </section>

        {/* FUNCIONALIDADES — a faixa a preto e branco */}
        <section
          id="funcionalidades"
          aria-labelledby="funcionalidades-titulo"
          className="scroll-mt-12 bg-black py-24 text-white sm:py-32 dark:bg-[#161617]"
        >
          <div className={container}>
            <h2
              id="funcionalidades-titulo"
              className="max-w-[720px] text-[40px] font-semibold leading-[1.08] tracking-[-0.03em] text-balance sm:text-[56px]"
            >
              Todo o negócio, num único espaço.
            </h2>
            <p className="mt-5 max-w-[560px] text-[19px] leading-[1.45] text-pretty text-[#a1a1a6] sm:text-[21px]">
              Do primeiro contacto ao recibo, cada parte do dia tem o seu lugar.
            </p>

            <dl className="mt-16 grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
              {VISIBLE_FEATURES.map(({ title, text }) => (
                <div key={title} className="border-t border-white/20 py-7">
                  <dt className="text-[21px] font-semibold tracking-[-0.01em]">{title}</dt>
                  <dd className="mt-2 text-[17px] leading-[1.47] text-[#a1a1a6]">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* A APP DO CLIENTE: a app dos clientes do espaço (não o painel), ainda em testes. */}
        <section
          id="app-do-cliente"
          aria-labelledby="app-do-cliente-titulo"
          className="scroll-mt-12 bg-[var(--l-alt)] py-24 sm:py-32"
        >
          <div className={`${container} grid items-center gap-14 lg:grid-cols-2 lg:gap-20`}>
            <div>
              <h2
                id="app-do-cliente-titulo"
                className="text-[40px] font-semibold leading-[1.08] tracking-[-0.03em] text-balance sm:text-[56px]"
              >
                A app do cliente.
              </h2>
              <p className="mt-5 max-w-[520px] text-[19px] leading-[1.45] text-pretty text-[var(--l-muted)] sm:text-[21px]">
                É a app que os seus clientes vão instalar no telemóvel para marcar no seu espaço, sem
                telefonemas nem mensagens. A gestão do negócio continua aqui, no painel.
              </p>
              {/* Sem link para o APK: é uma build interna. Voltar a pôr o download quando estiver nas lojas. */}
              <div className="mt-9">
                <p className="inline-flex min-h-8 items-center rounded-full border border-[var(--l-hairline)] px-3.5 text-[14px] font-medium">
                  Em fase de testes
                </p>
                <p className="mt-4 max-w-[440px] text-[14px] leading-[1.45] text-[var(--l-muted)]">
                  A versão para Android está em testes e ainda não está nas lojas. Até lá, o espaço
                  regista as marcações no painel.
                </p>
              </div>
            </div>

            <ol className="overflow-hidden rounded-[22px] bg-[var(--l-bg)] dark:bg-[#1c1c1e]">
              {CLIENT_APP_STEPS.map((step, index) => (
                <li
                  key={step}
                  className="flex items-center gap-5 border-b border-[var(--l-hairline)]/60 px-6 py-5 last:border-b-0 sm:px-8 sm:py-6"
                >
                  <span className="w-6 shrink-0 text-[21px] font-semibold tabular-nums text-[var(--l-muted)]">
                    {index + 1}
                  </span>
                  <span className="text-[19px] font-medium">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* PARA QUEM */}
        <section
          id="para-quem"
          aria-labelledby="para-quem-titulo"
          className="scroll-mt-12 py-24 sm:py-32"
        >
          <div className={container}>
            <h2
              id="para-quem-titulo"
              className="max-w-[720px] text-[40px] font-semibold leading-[1.08] tracking-[-0.03em] text-balance sm:text-[56px]"
            >
              Para quem trabalha por marcação.
            </h2>
            <p className="mt-5 max-w-[560px] text-[19px] leading-[1.45] text-pretty text-[var(--l-muted)] sm:text-[21px]">
              Barbearias, salões, estúdios de nails, spas e muitos outros espaços onde cada hora conta.
            </p>

            <ul className="mt-14 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-6">
              {BUSINESS_CATEGORIES.map((category) => (
                <li key={category} className="group">
                  <div className="overflow-hidden rounded-[18px] bg-[var(--l-alt)]">
                    <Image
                      src={categoryImage(category)}
                      alt=""
                      width={400}
                      height={400}
                      sizes="(min-width: 1024px) 200px, (min-width: 640px) 33vw, 50vw"
                      className="aspect-square w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  </div>
                  <p className="mt-3 text-[15px] font-medium">{category}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/*
          PERGUNTAS FREQUENTES — <details> nativo: abre e fecha sem JavaScript, e as respostas
          estão sempre no HTML para quem o lê (motores de busca e assistentes).
        */}
        <section
          id="perguntas-frequentes"
          aria-labelledby="perguntas-frequentes-titulo"
          className="scroll-mt-12 pb-24 sm:pb-32"
        >
          <div className={container}>
            <div className="border-t border-[var(--l-hairline)] pt-20 sm:pt-24">
              <h2
                id="perguntas-frequentes-titulo"
                className="max-w-[720px] text-[40px] font-semibold leading-[1.08] tracking-[-0.03em] text-balance sm:text-[56px]"
              >
                Perguntas frequentes.
              </h2>

              <div className="mt-12 max-w-[880px] border-t border-[var(--l-hairline)] sm:mt-14">
                {FAQS.map(({ question, answer, link }) => (
                  <details key={question} className="group border-b border-[var(--l-hairline)]">
                    <summary
                      className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-6 rounded-sm py-5 [&::-webkit-details-marker]:hidden ${focusRing}`}
                    >
                      <h3 className="text-[19px] font-semibold leading-[1.3] tracking-[-0.01em] sm:text-[21px]">
                        {question}
                      </h3>
                      <ChevronDown
                        aria-hidden="true"
                        className="h-5 w-5 shrink-0 text-[var(--l-muted)] transition-transform duration-200 group-open:rotate-180"
                        strokeWidth={2}
                      />
                    </summary>
                    <div className="pb-6 pr-10">
                      <p className="max-w-[680px] text-[17px] leading-[1.47] text-pretty text-[var(--l-muted)]">
                        {answer}
                      </p>
                      {link ? (
                        <p className="mt-3">
                          <TextLink href={link.href}>{link.label}</TextLink>
                        </p>
                      ) : null}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FECHO */}
        <section className="bg-[var(--l-alt)] px-5 py-24 text-center sm:px-8 sm:py-32">
          <div className="mx-auto max-w-[720px]">
            <BrandIcon size={64} className="mx-auto" />
            <h2 className="mt-8 text-[40px] font-semibold leading-[1.08] tracking-[-0.03em] text-balance sm:text-[56px]">
              Comece hoje.
            </h2>
            <p className="mx-auto mt-5 max-w-[520px] text-[19px] leading-[1.45] text-pretty text-[var(--l-muted)] sm:text-[21px]">
              Crie a conta do seu espaço no {SITE_NAME} e comece a organizar a agenda hoje.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
              <Link href="/cadastro" className={primaryButton}>
                Criar conta
              </Link>
            </div>
            <p className="mt-6 text-[14px] text-[var(--l-muted)]">
              Já tem conta?{" "}
              <Link href="/login" className={`text-[var(--l-link)] hover:underline underline-offset-4 ${focusRing}`}>
                Entrar
              </Link>
            </p>
          </div>
        </section>
      </main>

      <footer className="bg-[var(--l-alt)] text-[12px] text-[var(--l-muted)]">
        <div className={container}>
          <div className="border-t border-[var(--l-hairline)] pb-8 pt-10">
            <div className="flex flex-col gap-10 sm:flex-row sm:justify-between">
              <div>
                <BrandLogo size={32} tagline plusClassName="text-[var(--l-link)]" className="text-[var(--l-text)]" />
              </div>

              <div className="grid grid-cols-2 gap-x-14 gap-y-8 sm:grid-cols-3">
                <FooterColumn title="Produto">
                  <FooterLink href="#funcionalidades">Funcionalidades</FooterLink>
                  <FooterLink href="#para-quem">Para quem</FooterLink>
                  <FooterLink href="#app-do-cliente">App do cliente</FooterLink>
                  <FooterLink href="#perguntas-frequentes">Perguntas frequentes</FooterLink>
                </FooterColumn>
                <FooterColumn title="Conta">
                  <FooterLink href="/cadastro">Criar conta</FooterLink>
                  <FooterLink href="/login">Entrar</FooterLink>
                </FooterColumn>
                <FooterColumn title="Legal">
                  <FooterLink href="/termos">Termos de utilização</FooterLink>
                  <FooterLink href="/termos/privacidade">Política de privacidade</FooterLink>
                </FooterColumn>
              </div>
            </div>

            <p className="mt-10 border-t border-[var(--l-hairline)] pt-5">
              Copyright © {new Date().getFullYear()} {COMPANY_NAME}. Todos os direitos reservados.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="font-semibold text-[var(--l-text)]">{title}</h3>
      <ul className="mt-3 space-y-2.5">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  const className = `hover:text-[var(--l-text)] hover:underline underline-offset-2 ${focusRing} rounded-sm`;
  return (
    <li>
      {href.startsWith("#") ? (
        <a href={href} className={className}>
          {children}
        </a>
      ) : (
        <Link href={href} className={className}>
          {children}
        </Link>
      )}
    </li>
  );
}
