import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BUSINESS_CATEGORIES } from "@slotix/types";
import { BrandIcon } from "@/components/brand/BrandLogo";
import { ApkDownload, FaqList, LandingShell, TextLink, container, focusRing, primaryButton } from "@/components/landing/Landing";
import { categoryImage } from "@/lib/category-images";
import { joinPt } from "@/lib/utils";
import {
  COMPANY_EMAIL,
  COMPANY_NAME,
  PRODUCT_DESCRIPTION,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  SITE_TITLE,
  SITE_URL,
  PAYMENTS_FAQ,
  PRICE_FAQ,
  VISIBLE_FEATURES,
  faqEntities,
  pageJsonLd,
  pageMetadata,
  type FaqItem,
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
 * Perguntas frequentes: as respostas que um motor de busca ou um assistente pode citar. Só
 * factos confirmados no produto (o painel é gratuito; sem planos pagos nem lojas de apps). A
 * lista completa, com respostas mais desenvolvidas, está em /perguntas-frequentes. As respostas
 * do preço e dos pagamentos são as mesmas nas duas páginas (PRICE_FAQ, PAYMENTS_FAQ).
 */
const FAQS: FaqItem[] = [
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
  PRICE_FAQ,
  {
    question: `O ${SITE_NAME} funciona em Angola?`,
    // Valores em AOA (Intl, "Kz") nos serviços, pagamentos e financeiro; APP_TIMEZONE é Africa/Luanda.
    answer: `Sim. O ${SITE_NAME} está preparado para negócios em Angola e suporta valores em kwanzas (Kz/AOA), além de utilizar o fuso horário de Luanda. A localização do espaço marca-se no mapa, com as províncias de Angola.`,
  },
  {
    question: "Como é que os clientes fazem marcações?",
    answer:
      "Pela app do cliente, para Android, que se baixa aqui no site (ficheiro APK): cada cliente escolhe o serviço, o profissional, o dia e a hora, e a marcação chega à agenda do espaço a aguardar confirmação. As marcações feitas por telefone, por mensagem ou ao balcão registam-se no painel.",
    link: { href: "/app-do-cliente", label: "Saber mais sobre a app do cliente" },
  },
  {
    question: "Que funcionalidades estão disponíveis?",
    answer: `O painel reúne ${joinPt(VISIBLE_FEATURES.map((feature) => feature.title.toLowerCase()))}. Cada pagamento fica ligado à sua marcação, com recibo, e o financeiro compara a receita do mês com a do mês anterior.`,
    link: { href: "#funcionalidades", label: "Ver as funcionalidades" },
  },
  PAYMENTS_FAQ,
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
  mainEntity: faqEntities(FAQS),
};

// Ilustração da agenda do dia (não é uma captura): nomes de exemplo, estados reais do painel.
const SAMPLE_DAY = [
  { time: "09:00", client: "Faustino", service: "Corte e barba · 40 min", confirmed: true },
  { time: "10:30", client: "Clay", service: "Massagem · 1 h", confirmed: true },
  { time: "12:00", client: "Simão", service: "Tatuagem · 2 h", confirmed: false },
  { time: "14:30", client: "Monteiro", service: "Corte de cabelo · 30 min", confirmed: true },
];

// Os passos do cliente na app, do início à marcação na agenda do espaço.
const CLIENT_APP_STEPS = [
  "Encontra o seu espaço",
  "Escolhe o serviço e o profissional",
  "Escolhe o dia e a hora",
  "A marcação chega à sua agenda",
];

// Ilustração do passo "Data e horário" da marcação na app (booking/date.tsx), com o azul da app.
const SAMPLE_DAYS = [
  { day: "Seg", number: 15 },
  { day: "Ter", number: 16, selected: true },
  { day: "Qua", number: 17 },
  { day: "Qui", number: 18 },
  { day: "Sex", number: 19 },
];
const SAMPLE_TIMES = ["09:00", "10:30", "11:15", "13:00", "14:30", "16:00"];
const SAMPLE_TIME = "10:30";
const BOOKING_STEP_LABELS = ["Serviço", "Profissional", "Data", "Confirmar"];

function ClientAppPreview() {
  return (
    <div
      role="img"
      aria-label="Ilustração da app do cliente do Agenda+: o passo de escolher o dia e a hora de uma marcação."
      className="mx-auto w-full max-w-[300px] rounded-[48px] bg-[#1d1d1f] p-[10px] shadow-[0_30px_60px_-20px_rgb(0_0_0/0.35)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.12)]"
    >
      <div className="relative overflow-hidden rounded-[38px] bg-[#F5F5F2] text-black dark:bg-black dark:text-white">
        {/* Barra de estado, com a ilha ao centro */}
        <div className="flex items-center justify-between px-7 pb-1 pt-3 text-[12px] font-semibold">
          <span>9:41</span>
          <span aria-hidden="true" className="h-[22px] w-[76px] rounded-full bg-black" />
          <span className="tracking-tight">5G</span>
        </div>

        <div className="px-4 pb-4">
          {/* Topo da marcação: voltar, título e os quatro passos */}
          <div className="flex items-center pt-2">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[18px] leading-none dark:bg-[#1c1c1e]"
            >
              ‹
            </span>
            <p className="flex-1 pr-8 text-center text-[15px] font-semibold">Data e horário</p>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {BOOKING_STEP_LABELS.map((label, index) => (
              <div key={label}>
                <span className={`block h-1 rounded-full ${index < 3 ? "bg-[#1451D6]" : "bg-black/10 dark:bg-white/15"}`} />
                <span
                  className={`mt-1 block truncate text-[9px] ${index === 2 ? "font-semibold text-[#1451D6]" : "text-black/45 dark:text-white/50"}`}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>

          {/* O serviço escolhido */}
          <div className="mt-4 rounded-2xl bg-white px-3.5 py-3 dark:bg-[#1c1c1e]">
            <p className="text-[10px] text-black/45 dark:text-white/50">Serviço</p>
            <p className="mt-0.5 text-[14px] font-semibold">Tranças</p>
            <p className="text-[11px] text-black/55 dark:text-white/60">180 min · 25 000 Kz</p>
          </div>

          <p className="mt-4 text-[13px] font-semibold">Escolha o melhor dia</p>
          <div className="mt-2 grid grid-cols-5 gap-1.5">
            {SAMPLE_DAYS.map(({ day, number, selected }) => (
              <div
                key={number}
                className={`rounded-xl py-2 text-center ${selected ? "bg-[#1451D6] text-white" : "bg-white dark:bg-[#1c1c1e]"}`}
              >
                <span className={`block text-[9px] ${selected ? "" : "text-black/45 dark:text-white/50"}`}>{day}</span>
                <span className="block text-[15px] font-semibold tabular-nums">{number}</span>
                <span className={`block text-[9px] ${selected ? "" : "text-black/45 dark:text-white/50"}`}>dez</span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-baseline justify-between">
            <p className="text-[13px] font-semibold">Quando prefere?</p>
            <p className="text-[10px] text-black/45 dark:text-white/50">Luanda</p>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {SAMPLE_TIMES.map((time) => (
              <span
                key={time}
                className={`rounded-xl py-2 text-center text-[13px] font-medium tabular-nums ${
                  time === SAMPLE_TIME ? "bg-[#1451D6] text-white" : "bg-white dark:bg-[#1c1c1e]"
                }`}
              >
                {time}
              </span>
            ))}
          </div>

          {/* O resumo e o botão de continuar, no fundo do ecrã */}
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-white px-3.5 py-3 dark:bg-[#1c1c1e]">
            <div className="min-w-0">
              <p className="text-[10px] text-black/45 dark:text-white/50">O seu agendamento</p>
              <p className="truncate text-[13px] font-semibold">Ter, 16 dez · {SAMPLE_TIME}</p>
            </div>
            <span className="shrink-0 rounded-full bg-[#1451D6] px-4 py-2 text-[12px] font-semibold text-white">
              Continuar
            </span>
          </div>
          <span aria-hidden="true" className="mx-auto mt-4 block h-1 w-28 rounded-full bg-black/80 dark:bg-white/80" />
        </div>
      </div>
    </div>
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
    <LandingShell jsonLdBlocks={[PAGE_JSON_LD, FAQ_JSON_LD]}>
      {/* ABERTURA: texto à esquerda e a agenda à direita em ecrãs largos; empilhado no telemóvel. */}
      <section className="overflow-hidden pb-20 pt-14 sm:pb-28 sm:pt-20 lg:pt-24">
        <div className={`${container} grid items-center gap-14 lg:grid-cols-[1.15fr_1fr] lg:gap-16`}>
          <div className="fade-up text-center lg:text-left">
            {/*
              O nome do produto por cima do slogan, como nas páginas de produto da Apple: o título
              diz de quem é a frase, e quem lê só o <h1> (motores de busca, assistentes) fica com
              "Agenda+ Organize hoje. Avance amanhã.". Uma frase do slogan por linha.
            */}
            <h1 className="text-[clamp(40px,7vw,72px)] font-semibold leading-[1.05] tracking-[-0.035em] lg:text-[52px] xl:text-[60px]">
              <span className="mb-3 block text-[21px] leading-[1.2] tracking-[-0.01em] sm:mb-4 sm:text-[24px]">
                {SITE_NAME}
              </span>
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
            {/* O preço junto ao "Criar conta": o painel para negócios é gratuito (não falar da app do cliente). */}
            <p className="mt-8 text-[14px] text-[var(--l-muted)]">
              <strong className="font-semibold text-[var(--l-text)]">O painel de gestão {SITE_NAME} é gratuito para negócios.</strong> Um produto{" "}
              {COMPANY_NAME}, feito em Angola.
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

      {/* A APP DO CLIENTE: o APK é a app dos clientes do espaço, não o painel do negócio. */}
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
              A app do cliente. Já a funcionar.
            </h2>
            <p className="mt-5 max-w-[520px] text-[19px] leading-[1.45] text-pretty text-[var(--l-muted)] sm:text-[21px]">
              Os seus clientes instalam-na no telemóvel e marcam no seu espaço em poucos toques, sem
              telefonemas nem mensagens. Cada marcação chega à sua agenda a aguardar confirmação, e a
              gestão do negócio continua aqui, no painel.
            </p>

            <ol className="mt-8 max-w-[520px] border-t border-[var(--l-hairline)]">
              {CLIENT_APP_STEPS.map((step, index) => (
                <li
                  key={step}
                  className="flex items-center gap-4 border-b border-[var(--l-hairline)] py-3.5"
                >
                  <span className="w-5 shrink-0 text-[17px] font-semibold tabular-nums text-[var(--l-muted)]">
                    {index + 1}
                  </span>
                  <span className="text-[17px] font-medium">{step}</span>
                </li>
              ))}
            </ol>

            <div className="mt-9">
              <ApkDownload />
              <p className="mt-6">
                <TextLink href="/app-do-cliente">Saber mais sobre a app do cliente</TextLink>
              </p>
            </div>
          </div>

          <ClientAppPreview />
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

      {/* PERGUNTAS FREQUENTES — as principais; a lista completa está em /perguntas-frequentes. */}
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

            <div className="mt-12 sm:mt-14">
              <FaqList items={FAQS} />
            </div>
            <p className="mt-8">
              <TextLink href="/perguntas-frequentes">Ver todas as perguntas</TextLink>
            </p>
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
    </LandingShell>
  );
}
