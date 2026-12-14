import type { Metadata } from "next";
import Link from "next/link";
import {
  FaqList,
  LandingShell,
  PageIntro,
  TextLink,
  container,
  focusRing,
  primaryButton,
} from "@/components/landing/Landing";
import { COMPANY_EMAIL, COMPANY_NAME, PRICE_FAQ, SITE_NAME, faqEntities, pageJsonLd, pageMetadata, type FaqItem } from "@/lib/site";

/*
 * Todas as perguntas frequentes, por tema, com respostas mais completas do que as da página
 * inicial. Só factos confirmados no código: o painel é gratuito (PRICE_FAQ, igual à da página
 * inicial); sem planos pagos, métodos de pagamento nem lojas de apps (a app do cliente
 * instala-se pelo APK). Ao mudar o produto, rever as respostas.
 */
const TITLE = "Perguntas frequentes";
const DESCRIPTION =
  "Respostas sobre o Agenda+: o que é, quanto custa, para que negócios serve, funcionalidades, acesso ao painel, marcações, Angola e a NAUS Digital.";

export const metadata: Metadata = pageMetadata("/perguntas-frequentes", TITLE, DESCRIPTION);

const TOPICS: { id: string; title: string; items: FaqItem[] }[] = [
  {
    id: "sobre",
    title: `Sobre o ${SITE_NAME}`,
    items: [
      {
        question: `O que é exatamente o ${SITE_NAME} e para que serve?`,
        answer: `O ${SITE_NAME} é uma plataforma da ${COMPANY_NAME} para negócios que trabalham por marcação: gestão inteligente de agendamentos para negócios que querem crescer. No dia a dia, o espaço usa um painel onde tem a agenda, os clientes, os serviços, a equipa, os pagamentos e a receita do mês, tudo no mesmo sítio.`,
      },
      {
        question: `Que tipos de negócio podem usar o ${SITE_NAME}?`,
        // As mesmas categorias de BUSINESS_CATEGORIES, que o espaço escolhe ao criar a conta.
        answer:
          "Qualquer negócio que trabalhe por marcação. Ao criar a conta, o espaço escolhe o seu tipo: barbearia, salão, nails, spa, estética, tranças, maquilhagem, pestanas e sobrancelhas, depilação, massagens, tatuagem e piercing, ou pet shop.",
        link: { href: "/#para-quem", label: "Ver para quem é" },
      },
      PRICE_FAQ,
    ],
  },
  {
    id: "funcionalidades",
    title: "Funcionalidades",
    items: [
      {
        question: "O que se pode fazer no painel?",
        answer:
          "Na agenda, ver o dia num relance: o próximo atendimento, o que está confirmado e o que aguarda resposta. Em clientes, guardar os contactos e as visitas de cada um. Em serviços, manter o catálogo com o preço e a duração de cada serviço. Em equipa, gerir os profissionais e o que cada um pode ver e fazer. Em pagamentos, ligar cada pagamento à sua marcação, com recibo. No financeiro, acompanhar a receita do mês.",
        link: { href: "/#funcionalidades", label: "Ver as funcionalidades" },
      },
      {
        question: "Como funciona a gestão da equipa?",
        answer:
          "Cada profissional tem a sua própria conta para entrar no painel. O dono do espaço pode marcar um profissional como ausente no dia e desativar uma conta, que deixa então de poder entrar.",
      },
      {
        question: "Como se registam os pagamentos e os recibos?",
        answer:
          "Cada pagamento fica ligado à marcação a que diz respeito. Pode anexar o comprovativo enviado pelo cliente e o recibo fica pronto a imprimir ou a guardar em PDF.",
      },
      {
        question: "O que mostra a área financeira?",
        answer:
          "A receita do mês e a de hoje, os pagamentos recebidos e o ticket médio, a comparação com o mês anterior, os serviços e os profissionais mais rentáveis e a divisão por método de pagamento. A lista de transações pode ser exportada.",
      },
    ],
  },
  {
    id: "painel",
    title: "Começar e aceder ao painel",
    items: [
      {
        question: `Como começo a usar o ${SITE_NAME}?`,
        answer:
          "Crie a conta do espaço e escolha o tipo de negócio. Depois, no painel, registe os serviços com o preço e a duração, a equipa, o horário de funcionamento e a localização do espaço no mapa. A partir daí, as marcações passam a viver na agenda.",
        link: { href: "/cadastro", label: "Criar conta" },
      },
      {
        question: "Preciso de instalar algum programa?",
        answer: `Não. O painel do ${SITE_NAME} funciona no navegador, no computador ou no telemóvel: basta entrar com o email e a palavra-passe da conta.`,
        link: { href: "/login", label: "Entrar" },
      },
      {
        question: "Posso entrar com a minha conta Google?",
        answer:
          "Sim, desde que a conta do espaço já exista: na página de entrada, o botão do Google entra com o mesmo email com que a conta foi criada.",
      },
      {
        question: "Em que línguas está o painel?",
        // O botão PT/EN (Translator) traduz pelo dicionário lib/i18n/en.ts; o que lá não está fica em português.
        answer:
          "O painel disponibiliza um seletor de idioma entre português e inglês. A disponibilidade das traduções pode variar conforme a área da plataforma.",
      },
    ],
  },
  {
    id: "marcacoes",
    title: "Marcações",
    items: [
      {
        question: "Como se regista uma marcação?",
        answer:
          "No painel, em Novo agendamento: escolhe-se o cliente, o serviço, o profissional, o dia e a hora. Quem ainda não é cliente do espaço pode ser acrescentado nesse momento, por isso serve também para as marcações feitas por telefone, por mensagem ou ao balcão.",
      },
      {
        question: "Que estados pode ter uma marcação?",
        answer:
          "Pendente, enquanto aguarda a confirmação do espaço; confirmado; concluído, depois do atendimento; cancelado, pelo cliente ou pelo espaço; e não compareceu, quando o cliente faltou sem cancelar.",
      },
      {
        question: "Os clientes já podem marcar sozinhos pelo telemóvel?",
        answer:
          "Sim. Na app do cliente, para Android, cada cliente escolhe o espaço, o serviço, o profissional, o dia e a hora, e a marcação chega à agenda do espaço a aguardar confirmação. A app baixa-se aqui no site, como ficheiro APK.",
        link: { href: "/app-do-cliente", label: "Baixar a app do cliente" },
      },
    ],
  },
  {
    id: "angola",
    title: "Angola",
    items: [
      {
        question: `O ${SITE_NAME} está adaptado a negócios em Angola?`,
        answer:
          "Sim. Os valores dos serviços, dos pagamentos e do financeiro aparecem em kwanzas (Kz/AOA), as horas seguem o fuso horário de Luanda e a localização do espaço marca-se no mapa, com as províncias de Angola.",
      },
    ],
  },
  {
    id: "naus-digital",
    title: `${COMPANY_NAME} e contacto`,
    items: [
      {
        question: `Quem é a ${COMPANY_NAME}?`,
        answer: `A ${COMPANY_NAME} é a empresa que desenvolve o ${SITE_NAME} e é responsável pela plataforma, como indicam os Termos de utilização e a Política de privacidade.`,
        link: { href: "/termos", label: "Termos de utilização" },
      },
      {
        question: `Como posso falar com a equipa do ${SITE_NAME}?`,
        answer: `Por email, para ${COMPANY_EMAIL}. É também o contacto indicado nos Termos de utilização e na Política de privacidade.`,
      },
    ],
  },
];

// A página inteira é um FAQPage (um tipo de WebPage) com todas as perguntas visíveis.
const PAGE_JSON_LD = pageJsonLd("/perguntas-frequentes", TITLE, DESCRIPTION, {
  "@type": "FAQPage",
  mainEntity: faqEntities(TOPICS.flatMap((topic) => topic.items)),
});

export default function PerguntasFrequentesPage() {
  return (
    <LandingShell jsonLdBlocks={[PAGE_JSON_LD]}>
      <PageIntro
        title={TITLE}
        lead={`Respostas claras sobre o ${SITE_NAME}: o que é, para quem é, o que faz, como se usa e quem está por trás.`}
      >
        {/* Índice dos temas: no telemóvel, salta direto para o que interessa. */}
        <nav aria-label="Temas" className="mt-10">
          <ul className="flex flex-wrap gap-2">
            {TOPICS.map((topic) => (
              <li key={topic.id}>
                <a
                  href={`#${topic.id}`}
                  className={`inline-flex min-h-9 items-center rounded-full border border-[var(--l-hairline)] px-4 text-[14px] transition-colors hover:bg-[var(--l-alt)] ${focusRing}`}
                >
                  {topic.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </PageIntro>

      {TOPICS.map((topic) => (
        <section key={topic.id} id={topic.id} aria-labelledby={`${topic.id}-titulo`} className="scroll-mt-12 pb-16 sm:pb-20">
          <div className={container}>
            <h2
              id={`${topic.id}-titulo`}
              className="mb-6 text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] sm:mb-8 sm:text-[34px]"
            >
              {topic.title}
            </h2>
            <FaqList items={topic.items} />
          </div>
        </section>
      ))}

      {/* FECHO */}
      <section className="bg-[var(--l-alt)] px-5 py-20 text-center sm:px-8 sm:py-28">
        <div className="mx-auto max-w-[720px]">
          <h2 className="text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-balance sm:text-[44px]">
            Ainda tem dúvidas?
          </h2>
          <p className="mx-auto mt-5 max-w-[520px] text-[19px] leading-[1.45] text-pretty text-[var(--l-muted)]">
            Escreva para{" "}
            <a href={`mailto:${COMPANY_EMAIL}`} className={`text-[var(--l-link)] hover:underline underline-offset-4 ${focusRing}`}>
              {COMPANY_EMAIL}
            </a>{" "}
            ou crie a conta do seu espaço e experimente o painel.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-6">
            <Link href="/cadastro" className={primaryButton}>
              Criar conta
            </Link>
            <TextLink href="/app-do-cliente">Conhecer a app do cliente</TextLink>
          </div>
        </div>
      </section>
    </LandingShell>
  );
}
