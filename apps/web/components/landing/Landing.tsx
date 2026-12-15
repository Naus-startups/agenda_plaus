import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDown, ChevronRight, Download } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ANDROID_APK_URL, COMPANY_EMAIL, COMPANY_NAME, SITE_NAME, jsonLd, type FaqItem } from "@/lib/site";

/*
 * As peças das páginas públicas (início, perguntas frequentes, app do cliente): a mesma barra,
 * o mesmo rodapé e a mesma lista de perguntas. Estáticas e sem JavaScript próprio. As cores
 * vêm de .landing (globals.css), que também trata do tema escuro.
 */

// Largura e margens laterais de todas as secções: ocupa o ecrã sem as linhas ficarem longas.
export const container = "mx-auto w-full max-w-[1280px] px-5 sm:px-8 lg:px-12";

export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--l-link)]";

// Botão principal: o azul só aparece aqui e nos links, como nas páginas da Apple.
export const primaryButton = `inline-flex min-h-11 items-center justify-center rounded-full bg-[#0071e3] px-6 text-[17px] font-normal text-white transition-[background-color,transform] duration-150 hover:bg-[#0077ed] active:scale-[0.97] ${focusRing}`;

// Títulos de secção e texto de apoio, iguais em todas as páginas.
export const sectionTitle = "max-w-[720px] text-[40px] font-semibold leading-[1.08] tracking-[-0.03em] text-balance sm:text-[56px]";
export const sectionLead = "mt-5 max-w-[560px] text-[19px] leading-[1.45] text-pretty text-[var(--l-muted)] sm:text-[21px]";

/*
 * O download do APK da app do cliente (a app onde os clientes do espaço marcam, não o painel),
 * com a nota de instalação por baixo. Usado na secção da página inicial e em /app-do-cliente.
 */
export function ApkDownload() {
  return (
    <div>
      <a href={ANDROID_APK_URL} download className={primaryButton}>
        <Download aria-hidden="true" className="mr-2 h-4 w-4" strokeWidth={2} />
        Baixar a app do cliente
      </a>
      <p className="mt-4 max-w-[440px] text-[14px] leading-[1.45] text-[var(--l-muted)]">
        Para Android (ficheiro APK). É a app que os clientes instalam para marcar no espaço. Ao
        instalar, o telemóvel pode pedir para permitir apps desta origem.
      </p>
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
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

const navLink = `hidden rounded-md px-3 py-2 opacity-80 transition-opacity hover:opacity-100 ${focusRing}`;

/*
 * A página pública inteira: JSON-LD, barra, conteúdo e rodapé.
 * data-no-translate: os textos destas páginas ainda não estão em lib/i18n/en.ts. Sem isto, quem
 * escolheu inglês no login via-as meio traduzidas. Tirar quando as traduções existirem.
 */
export function LandingShell({ jsonLdBlocks, children }: { jsonLdBlocks: object[]; children: ReactNode }) {
  return (
    <div data-no-translate className="landing flex min-h-screen flex-col antialiased">
      {jsonLdBlocks.map((block, index) => (
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(block) }} />
      ))}

      {/* Barra translúcida: o conteúdo passa por baixo, desfocado. */}
      <header className="sticky top-0 z-40 bg-[color-mix(in_srgb,var(--l-bg)_80%,transparent)] backdrop-blur-xl backdrop-saturate-150">
        <nav aria-label="Principal" className={`${container} flex h-12 items-center justify-between gap-3`}>
          <Link href="/" aria-label={SITE_NAME} className={`rounded-md ${focusRing}`}>
            <BrandLogo size={24} plusClassName="text-[var(--l-link)]" />
          </Link>

          <div className="flex items-center gap-1 text-[13px] sm:gap-2">
            <Link href="/#funcionalidades" className={`${navLink} md:inline`}>
              Funcionalidades
            </Link>
            <Link href="/#para-quem" className={`${navLink} lg:inline`}>
              Para quem
            </Link>
            <Link href="/perguntas-frequentes" className={`${navLink} lg:inline`}>
              Perguntas frequentes
            </Link>
            {/* Ordem: baixar a app, entrar e criar conta. O APK da app dos clientes (onde marcam), não do painel: o texto tem de o dizer. */}
            <a
              href={ANDROID_APK_URL}
              download
              aria-label="Baixar a app do cliente Agenda+ para Android (APK), para os clientes marcarem"
              title="App para os seus clientes marcarem no seu espaço — Android (APK)"
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--l-hairline)] px-3 transition-colors hover:bg-[var(--l-alt)] active:scale-[0.97] ${focusRing}`}
            >
              <Download aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
              <span>
                Baixar app<span className="hidden sm:inline"> do cliente</span>
                <span className="hidden xl:inline"> (Android)</span>
              </span>
            </a>
            <Link href="/login" className={`${navLink} min-[400px]:inline`}>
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

      <main className="flex-1">{children}</main>

      <footer className="bg-[var(--l-alt)] text-[12px] text-[var(--l-muted)]">
        <div className={container}>
          <div className="border-t border-[var(--l-hairline)] pb-8 pt-10">
            <div className="flex flex-col gap-10 sm:flex-row sm:justify-between">
              <div>
                <BrandLogo size={32} tagline plusClassName="text-[var(--l-link)]" className="text-[var(--l-text)]" />
              </div>

              <div className="grid grid-cols-2 gap-x-14 gap-y-8 lg:grid-cols-4">
                <FooterColumn title="Produto">
                  <FooterLink href="/#funcionalidades">Funcionalidades</FooterLink>
                  <FooterLink href="/#para-quem">Para quem</FooterLink>
                  <FooterLink href="/app-do-cliente">App do cliente</FooterLink>
                  <FooterLink href="/perguntas-frequentes">Perguntas frequentes</FooterLink>
                </FooterColumn>
                <FooterColumn title="Conta">
                  <FooterLink href="/cadastro">Criar conta</FooterLink>
                  <FooterLink href="/login">Entrar</FooterLink>
                </FooterColumn>
                <FooterColumn title="Empresa">
                  <FooterLink href="/sobre">Sobre a {COMPANY_NAME}</FooterLink>
                  <FooterLink href={`mailto:${COMPANY_EMAIL}`}>Contacto</FooterLink>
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
  return (
    <li>
      <Link href={href} className={`hover:text-[var(--l-text)] hover:underline underline-offset-2 ${focusRing} rounded-sm`}>
        {children}
      </Link>
    </li>
  );
}

/*
 * O topo de uma página interior: o caminho até ela (o mesmo do BreadcrumbList), o título e a
 * frase que diz do que trata a página.
 */
export function PageIntro({ title, lead, children }: { title: string; lead: ReactNode; children?: ReactNode }) {
  return (
    <section className="pb-16 pt-12 sm:pb-20 sm:pt-16">
      <div className={container}>
        <nav aria-label="Caminho" className="text-[14px] text-[var(--l-muted)]">
          <ol className="flex items-center gap-1.5">
            <li>
              <Link href="/" className={`hover:text-[var(--l-text)] hover:underline underline-offset-2 ${focusRing} rounded-sm`}>
                Início
              </Link>
            </li>
            <li aria-hidden="true">›</li>
            <li aria-current="page" className="text-[var(--l-text)]">
              {title}
            </li>
          </ol>
        </nav>
        <h1 className="mt-8 max-w-[820px] text-[clamp(40px,7vw,64px)] font-semibold leading-[1.05] tracking-[-0.035em] text-balance">
          {title}.
        </h1>
        <p className={`${sectionLead} sm:max-w-[640px]`}>{lead}</p>
        {children}
      </div>
    </section>
  );
}

/*
 * Perguntas e respostas com <details> nativo: abre e fecha sem JavaScript, e as respostas estão
 * sempre no HTML para quem o lê (motores de busca e assistentes). Cada pergunta é um <h3>.
 */
export function FaqList({ items }: { items: FaqItem[] }) {
  return (
    <div className="max-w-[880px] border-t border-[var(--l-hairline)]">
      {items.map(({ question, answer, link }) => (
        <details key={question} className="group border-b border-[var(--l-hairline)]">
          <summary
            className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-6 rounded-sm py-5 [&::-webkit-details-marker]:hidden ${focusRing}`}
          >
            <h3 className="text-[19px] font-semibold leading-[1.3] tracking-[-0.01em] sm:text-[21px]">{question}</h3>
            <ChevronDown
              aria-hidden="true"
              className="h-5 w-5 shrink-0 text-[var(--l-muted)] transition-transform duration-200 group-open:rotate-180"
              strokeWidth={2}
            />
          </summary>
          <div className="pb-6 pr-10">
            <p className="max-w-[680px] text-[17px] leading-[1.47] text-pretty text-[var(--l-muted)]">{answer}</p>
            {link ? (
              <p className="mt-3">
                <TextLink href={link.href}>{link.label}</TextLink>
              </p>
            ) : null}
          </div>
        </details>
      ))}
    </div>
  );
}
