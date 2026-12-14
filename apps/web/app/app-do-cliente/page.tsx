import type { Metadata } from "next";
import Link from "next/link";
import {
  LandingShell,
  PageIntro,
  TextLink,
  container,
  primaryButton,
  sectionLead,
  sectionTitle,
  testingBadge,
} from "@/components/landing/Landing";
import { SITE_NAME, pageJsonLd, pageMetadata } from "@/lib/site";

/*
 * A app de marcações dos clientes (apps/mobile), explicada a partir do que a versão de testes
 * já faz. Ainda é uma build interna, fora das lojas: sem link para o APK, sem datas e sem o que
 * está escondido enquanto não for lançada (fidelização, galeria, avaliações).
 */
const TITLE = "App do cliente";
const DESCRIPTION =
  "A app de marcações do Agenda+ para os clientes dos espaços: como funciona e em que ponto está. A versão para Android está em fase de testes.";

export const metadata: Metadata = pageMetadata("/app-do-cliente", TITLE, DESCRIPTION);

const PAGE_JSON_LD = pageJsonLd("/app-do-cliente", TITLE, DESCRIPTION);

// Os passos da marcação na app (Explorar, Pesquisar, Mapa e booking/service → professional → date → confirmation).
const BOOKING_STEPS = [
  {
    title: "Encontrar o espaço",
    text: "Por tipo de serviço, pela pesquisa ou no mapa, por província, município ou bairro. Com a localização ligada, cada espaço mostra a distância até lá.",
  },
  { title: "Escolher o serviço", text: "Cada serviço aparece com a duração e o preço em kwanzas." },
  {
    title: "Escolher o profissional",
    text: "Ou deixar «qualquer profissional» e ver os horários de toda a equipa.",
  },
  {
    title: "Escolher o dia e a hora",
    text: "Só aparecem as horas em que o espaço está aberto e há alguém livre.",
  },
  {
    title: "Confirmar",
    text: "A marcação chega à agenda do espaço e fica pendente até o espaço a confirmar.",
  },
];

// O que a pessoa pode fazer depois de marcar (ecrã Marcações e lembretes no telemóvel).
const AFTER_BOOKING = [
  {
    title: "Acompanhar o estado",
    text: "A marcação passa de pendente a confirmada e a concluída, à medida que o espaço a confirma e regista o pagamento.",
  },
  {
    title: "Cancelar",
    text: "Se não puder ir, cancela na app: o espaço é avisado e o horário fica livre para outra pessoa.",
  },
  {
    title: "Chegar ao espaço",
    text: "O caminho até lá, desenhado na app, e a opção de ligar para o espaço quando ele tem telefone.",
  },
  {
    title: "Receber lembretes",
    text: "Com os lembretes ligados, um aviso na véspera e outro uma hora antes da marcação.",
  },
];

export default function AppDoClientePage() {
  return (
    <LandingShell jsonLdBlocks={[PAGE_JSON_LD]}>
      <PageIntro
        title={TITLE}
        lead={`A app de marcações do ${SITE_NAME} para os clientes de cada espaço: encontram o espaço, escolhem o serviço, o profissional, o dia e a hora, e marcam sem telefonemas nem mensagens.`}
      >
        {/* Ainda é uma build interna: sem link de instalação nem datas. */}
        <div className="mt-10">
          <p className={testingBadge}>Em fase de testes</p>
          <p className="mt-4 max-w-[560px] text-[15px] leading-[1.5] text-[var(--l-muted)]">
            A versão para Android está em fase de testes e ainda não está disponível nas lojas. Esta página
            descreve o que a versão de testes já faz.
          </p>
        </div>
      </PageIntro>

      {/* COMO SE MARCA */}
      <section aria-labelledby="como-se-marca-titulo" className="bg-[var(--l-alt)] py-24 sm:py-32">
        <div className={container}>
          <h2 id="como-se-marca-titulo" className={sectionTitle}>
            Como se marca.
          </h2>
          <p className={sectionLead}>Do espaço à marcação, em cinco passos.</p>

          <ol className="mt-14 overflow-hidden rounded-[22px] bg-[var(--l-bg)] dark:bg-[#1c1c1e]">
            {BOOKING_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="flex gap-5 border-b border-[var(--l-hairline)]/60 px-6 py-6 last:border-b-0 sm:px-8 sm:py-7"
              >
                <span className="w-6 shrink-0 text-[21px] font-semibold tabular-nums text-[var(--l-muted)]">
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-[19px] font-semibold tracking-[-0.01em]">{step.title}</h3>
                  <p className="mt-1.5 max-w-[640px] text-[17px] leading-[1.47] text-[var(--l-muted)]">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* DEPOIS DE MARCAR */}
      <section aria-labelledby="depois-de-marcar-titulo" className="py-24 sm:py-32">
        <div className={container}>
          <h2 id="depois-de-marcar-titulo" className={sectionTitle}>
            Depois de marcar.
          </h2>
          <p className={sectionLead}>A marcação fica na app, sempre à mão.</p>

          <dl className="mt-14 grid gap-x-12 sm:grid-cols-2">
            {AFTER_BOOKING.map(({ title, text }) => (
              <div key={title} className="border-t border-[var(--l-hairline)] py-7">
                <dt className="text-[21px] font-semibold tracking-[-0.01em]">{title}</dt>
                <dd className="mt-2 text-[17px] leading-[1.47] text-[var(--l-muted)]">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* NO PAINEL DO ESPAÇO */}
      <section aria-labelledby="no-painel-titulo" className="bg-[var(--l-alt)] py-24 sm:py-32">
        <div className={container}>
          <h2 id="no-painel-titulo" className={sectionTitle}>
            E no painel do espaço?
          </h2>
          <p className={sectionLead}>
            As marcações feitas na app entram na mesma agenda do painel, a aguardar confirmação. A gestão do
            negócio (clientes, serviços, equipa e pagamentos) continua no painel, onde o espaço também regista
            as marcações feitas por telefone, por mensagem ou ao balcão.
          </p>
          <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
            <Link href="/cadastro" className={primaryButton}>
              Criar conta
            </Link>
            <TextLink href="/perguntas-frequentes#marcacoes">Perguntas sobre marcações</TextLink>
          </div>
        </div>
      </section>
    </LandingShell>
  );
}
