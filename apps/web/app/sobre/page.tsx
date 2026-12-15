import type { Metadata } from "next";
import Link from "next/link";
import { LandingShell, PageIntro, TextLink, container, focusRing, primaryButton, sectionLead, sectionTitle } from "@/components/landing/Landing";
import {
  COMPANY_EMAIL,
  COMPANY_NAME,
  ORGANIZATION_ID,
  SITE_AUDIENCE,
  SITE_NAME,
  SITE_TAGLINE,
  SOFTWARE_ID,
  VISIBLE_FEATURES,
  pageJsonLd,
  pageMetadata,
} from "@/lib/site";

/*
 * A página institucional: quem é a NAUS Digital e o que é o Agenda+. Só o que o site já afirma
 * noutras páginas (empresa de tecnologia feita em Angola, responsável pela plataforma, painel
 * gratuito para negócios, contacto por email). Sem morada, ano de fundação, equipa, clientes,
 * prémios nem números: nada disso está confirmado.
 */
const TITLE = `Sobre a ${COMPANY_NAME}`;
const DESCRIPTION = `A ${COMPANY_NAME} é uma empresa de tecnologia feita em Angola e a criadora do ${SITE_NAME}, a plataforma de gestão de agendamentos para negócios que trabalham por marcação.`;

export const metadata: Metadata = pageMetadata("/sobre", TITLE, DESCRIPTION);

/*
 * Um AboutPage (um tipo de WebPage) sobre a empresa: aponta para a Organization e o
 * SoftwareApplication do SITE_JSON_LD (que o layout já põe em todas as páginas) pelos @id,
 * sem os repetir.
 */
const PAGE_JSON_LD = pageJsonLd("/sobre", TITLE, DESCRIPTION, {
  "@type": "AboutPage",
  about: { "@id": ORGANIZATION_ID },
  mainEntity: { "@id": ORGANIZATION_ID },
  mentions: { "@id": SOFTWARE_ID },
});

export default function SobrePage() {
  return (
    <LandingShell jsonLdBlocks={[PAGE_JSON_LD]}>
      <PageIntro
        title={TITLE}
        lead={`A ${COMPANY_NAME} é uma empresa de tecnologia feita em Angola. É a empresa que cria, desenvolve e é responsável pelo ${SITE_NAME}.`}
      >
        <p className="mt-8 text-[21px] font-semibold tracking-[-0.01em] text-[var(--l-text)]">{SITE_TAGLINE}</p>
      </PageIntro>

      {/* O PRODUTO */}
      <section aria-labelledby="agenda-mais-titulo" className="bg-[var(--l-alt)] py-24 sm:py-32">
        <div className={container}>
          <h2 id="agenda-mais-titulo" className={sectionTitle}>
            O {SITE_NAME}, um produto {COMPANY_NAME}.
          </h2>
          <p className={sectionLead}>
            O {SITE_NAME} é uma plataforma de gestão de agendamentos para negócios que trabalham por marcação. A
            agenda, os clientes, os serviços, a equipa e os pagamentos do espaço ficam num só lugar, num painel que
            funciona no navegador.
          </p>

          <dl className="mt-14 grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
            {VISIBLE_FEATURES.map(({ title, text }) => (
              <div key={title} className="border-t border-[var(--l-hairline)] py-7">
                <dt className="text-[21px] font-semibold tracking-[-0.01em]">{title}</dt>
                <dd className="mt-2 text-[17px] leading-[1.47] text-[var(--l-muted)]">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* PARA QUEM E PREÇO */}
      <section aria-labelledby="para-quem-titulo" className="py-24 sm:py-32">
        <div className={container}>
          <h2 id="para-quem-titulo" className={sectionTitle}>
            Para quem é.
          </h2>
          <p className={sectionLead}>{SITE_AUDIENCE}</p>
          <p className="mt-8 max-w-[560px] text-[17px] leading-[1.47] text-[var(--l-muted)]">
            <strong className="font-semibold text-[var(--l-text)]">
              O painel de gestão {SITE_NAME} é gratuito para negócios.
            </strong>{" "}
            Os negócios podem criar a sua conta e utilizar o painel sem pagar.
          </p>
          <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
            <Link href="/" className={primaryButton}>
              Conhecer o {SITE_NAME}
            </Link>
            <TextLink href="/perguntas-frequentes">Perguntas frequentes</TextLink>
          </div>
        </div>
      </section>

      {/* CONTACTO */}
      <section aria-labelledby="contacto-titulo" className="bg-[var(--l-alt)] px-5 py-20 text-center sm:px-8 sm:py-28">
        <div className="mx-auto max-w-[720px]">
          <h2
            id="contacto-titulo"
            className="text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-balance sm:text-[44px]"
          >
            Falar com a {COMPANY_NAME}.
          </h2>
          <p className="mx-auto mt-5 max-w-[520px] text-[19px] leading-[1.45] text-pretty text-[var(--l-muted)]">
            Para qualquer dúvida sobre o {SITE_NAME}, escreva para{" "}
            <a href={`mailto:${COMPANY_EMAIL}`} className={`text-[var(--l-link)] hover:underline underline-offset-4 ${focusRing}`}>
              {COMPANY_EMAIL}
            </a>
            .
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-6">
            <a href={`mailto:${COMPANY_EMAIL}`} className={primaryButton}>
              Enviar email
            </a>
            <TextLink href="/perguntas-frequentes#naus-digital">Mais sobre a {COMPANY_NAME}</TextLink>
          </div>
        </div>
      </section>
    </LandingShell>
  );
}
