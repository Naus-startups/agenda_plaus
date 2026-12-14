import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  CalendarDays,
  Gift,
  Images,
  KeyRound,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { BUSINESS_CATEGORIES } from "@slotix/types";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { categoryImage } from "@/lib/category-images";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL, jsonLd, pageMetadata } from "@/lib/site";

/*
 * A apresentação pública do Agenda+. Estática e sem JavaScript próprio: abre depressa e o
 * Google lê tudo à primeira. Quem já tem sessão nem a vê, o proxy.ts manda-o para o painel.
 * Só fala do que o produto já faz; ao acrescentar uma secção, confirmar que existe no painel.
 */
export const metadata: Metadata = pageMetadata("/", SITE_TITLE, SITE_DESCRIPTION);

const PAGE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  "@id": `${SITE_URL}/#webpage`,
  url: SITE_URL,
  name: SITE_TITLE,
  description: SITE_DESCRIPTION,
  inLanguage: "pt-AO",
  isPartOf: { "@id": `${SITE_URL}/#website` },
  about: { "@id": `${SITE_URL}/#organization` },
};

/*
 * A app Agenda+ (a dos clientes) ainda não está nas lojas. Enquanto for false, a página não fala
 * dela nem do que só funciona através dela: a secção "A app Agenda+", a fidelização (pontos e
 * recompensas de quem tem conta na app) e a galeria (mostrada na página do espaço na app).
 * No dia do lançamento basta passar a true.
 */
const CLIENT_APP_LAUNCHED = false;

const FEATURES: { icon: LucideIcon; title: string; text: string; needsClientApp?: boolean }[] = [
  {
    icon: CalendarDays,
    title: "Agenda",
    text: "O dia num relance: o próximo atendimento, o que está confirmado e o que ainda aguarda resposta.",
  },
  {
    icon: Users,
    title: "Clientes",
    text: "Todos os seus clientes num só lugar, com os contactos e as visitas de cada um.",
  },
  {
    icon: Sparkles,
    title: "Serviços",
    text: "O catálogo do seu espaço, com o preço e a duração de cada serviço.",
  },
  {
    icon: UsersRound,
    title: "Equipa",
    text: "Os profissionais do espaço e o que cada um pode ver e fazer.",
  },
  {
    icon: ReceiptText,
    title: "Pagamentos",
    text: "Cada pagamento ligado à sua marcação, com recibo pronto a partilhar.",
  },
  {
    icon: TrendingUp,
    title: "Financeiro",
    text: "A receita do mês, comparada com a do mês anterior.",
  },
  {
    icon: Gift,
    title: "Fidelização",
    needsClientApp: true,
    text: "Pontos, recompensas e promoções para quem volta.",
  },
  {
    icon: Images,
    title: "Galeria",
    needsClientApp: true,
    text: "As fotografias do seu trabalho, na página do seu espaço.",
  },
];

const VISIBLE_FEATURES = FEATURES.filter((feature) => CLIENT_APP_LAUNCHED || !feature.needsClientApp);

// Ilustração da agenda do dia (não é uma captura): nomes de exemplo, estados reais do painel.
const SAMPLE_DAY = [
  { time: "09:00", client: "Ana M.", service: "Tranças", confirmed: true },
  { time: "10:30", client: "Carla S.", service: "Nails", confirmed: true },
  { time: "12:00", client: "Joana P.", service: "Pestanas e sobrancelhas", confirmed: false },
  { time: "14:30", client: "Rui T.", service: "Corte e barba", confirmed: true },
];

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]";

function PrimaryLink({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={`group inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--brand)] px-6 text-[15px] font-semibold text-white transition-colors duration-200 hover:bg-[var(--brand-hover)] ${focusRing} ${className}`}
    >
      {children}
      <ArrowRight
        aria-hidden="true"
        className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
      />
    </Link>
  );
}

function SecondaryLink({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border-strong)] px-6 text-[15px] font-semibold text-[var(--foreground)] transition-colors duration-200 hover:bg-[var(--surface-hover)] ${focusRing} ${className}`}
    >
      {children}
    </Link>
  );
}

function SectionHeading({ eyebrow, title, text }: { eyebrow: string; title: ReactNode; text?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-semibold text-[var(--brand-text)]">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-balance sm:text-[44px]">
        {title}
      </h2>
      {text && <p className="mt-5 text-lg leading-relaxed text-pretty text-[var(--muted)]">{text}</p>}
    </div>
  );
}

function DayPreview() {
  return (
    <div
      role="img"
      aria-label="Ilustração da agenda do dia no Agenda+, com quatro marcações e o respetivo estado."
      className="mx-auto w-full max-w-3xl rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-2 shadow-2xl"
    >
      <div className="rounded-[22px] border border-[var(--border)] bg-[var(--background)] p-5 sm:p-7">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">Hoje</p>
            <p className="mt-1 text-xl font-semibold tracking-[-0.02em]">4 marcações</p>
          </div>
          <p className="rounded-full bg-[var(--surface-secondary)] px-3 py-1 text-xs font-medium text-[var(--muted)]">
            Próximo às 09:00
          </p>
        </div>

        <ul className="mt-6 divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          {SAMPLE_DAY.map((item) => (
            <li key={item.time} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
              <span className="w-12 shrink-0 font-mono text-sm tabular-nums text-[var(--muted)]">{item.time}</span>
              <span
                aria-hidden="true"
                className={`h-9 w-1 shrink-0 rounded-full ${item.confirmed ? "bg-[var(--brand)]" : "bg-[var(--border-strong)]"}`}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{item.client}</span>
                <span className="block truncate text-sm text-[var(--muted)]">{item.service}</span>
              </span>
              <span
                className={`hidden shrink-0 rounded-full px-2.5 py-1 text-xs font-medium sm:inline ${
                  item.confirmed
                    ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                    : "bg-[var(--surface-secondary)] text-[var(--muted)]"
                }`}
              >
                {item.confirmed ? "Confirmado" : "Aguardando"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    // data-no-translate: os textos desta página ainda não estão em lib/i18n/en.ts. Sem isto, quem
    // escolheu inglês no login via-a meio traduzida. Tirar quando as traduções existirem.
    <div data-no-translate className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--foreground)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(PAGE_JSON_LD) }} />

      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--background)_82%,transparent)] backdrop-blur-xl">
        <nav aria-label="Principal" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
          <Link href="/" className={`rounded-lg ${focusRing}`}>
            <BrandLogo size={30} />
          </Link>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <a
              href="#funcionalidades"
              className={`hidden rounded-full px-3 py-2 text-sm font-medium text-[var(--muted)] transition-colors hover:text-[var(--foreground)] md:inline-flex ${focusRing}`}
            >
              Funcionalidades
            </a>
            <a
              href="#para-quem"
              className={`hidden rounded-full px-3 py-2 text-sm font-medium text-[var(--muted)] transition-colors hover:text-[var(--foreground)] md:inline-flex ${focusRing}`}
            >
              Para quem
            </a>
            {/* Abaixo de 360 px não cabe ao lado do "Criar conta"; o "Entrar" da abertura fica logo abaixo. */}
            <Link
              href="/login"
              className={`hidden min-h-10 items-center whitespace-nowrap rounded-full px-2.5 min-[360px]:inline-flex text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-hover)] sm:px-3 ${focusRing}`}
            >
              Entrar
            </Link>
            <Link
              href="/cadastro"
              className={`inline-flex min-h-10 items-center whitespace-nowrap rounded-full bg-[var(--foreground)] px-3.5 text-sm font-semibold text-[var(--background)] transition-opacity hover:opacity-85 sm:px-4 ${focusRing}`}
            >
              Criar conta
            </Link>
          </div>
        </nav>
      </header>

      <main className="flex-1">
        {/* ABERTURA */}
        <section className="overflow-hidden px-5 pb-20 pt-20 sm:px-6 sm:pb-28 sm:pt-28">
          <div className="fade-up mx-auto max-w-4xl text-center">
            <p className="text-sm font-semibold text-[var(--brand-text)]">
              Agendamento e gestão para negócios que trabalham por marcação
            </p>
            <h1 className="mt-5 text-[clamp(30px,calc((100vw_-_40px)/9.4),44px)] font-semibold leading-[1.04] tracking-[-0.045em] text-balance sm:text-7xl">
              Menos complexidade.{" "}
              <span className="text-[var(--brand-text)]">Mais possibilidades.</span>
            </h1>
            <p className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed text-pretty text-[var(--muted)] sm:text-xl">
              {SITE_DESCRIPTION}
            </p>
            <div className="mt-10 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <PrimaryLink href="/cadastro">Criar conta</PrimaryLink>
              <SecondaryLink href="/login">Entrar</SecondaryLink>
            </div>
          </div>

          <div className="fade-up mt-16 [animation-delay:120ms] sm:mt-20">
            <DayPreview />
          </div>
        </section>

        {/* FUNCIONALIDADES */}
        <section
          id="funcionalidades"
          aria-labelledby="funcionalidades-titulo"
          className="scroll-mt-16 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-20 sm:px-6 sm:py-28"
        >
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              eyebrow="Funcionalidades"
              title={<span id="funcionalidades-titulo">Todo o negócio, num único espaço.</span>}
              text="Do primeiro contacto ao recibo, cada parte do dia tem o seu lugar. Sem folhas soltas, sem mensagens perdidas."
            />

            <ul
              className={`mt-14 grid gap-px overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2 ${
                VISIBLE_FEATURES.length % 4 === 0 ? "lg:grid-cols-4" : "lg:grid-cols-3"
              }`}
            >
              {VISIBLE_FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="bg-[var(--surface)] p-7 transition-colors duration-200 hover:bg-[var(--surface-secondary)]">
                  <Icon aria-hidden="true" className="h-6 w-6 text-[var(--brand-text)]" strokeWidth={1.75} />
                  <h3 className="mt-6 text-lg font-semibold tracking-[-0.01em]">{title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* A APP DOS CLIENTES (só depois do lançamento nas lojas) */}
        {CLIENT_APP_LAUNCHED && (
          <section aria-labelledby="app-titulo" className="px-5 py-20 sm:px-6 sm:py-28">
            <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-20">
              <SectionHeading
                eyebrow="A app Agenda+"
                title={<span id="app-titulo">Os seus clientes marcam. A sua agenda acompanha.</span>}
                text="Na app Agenda+, os clientes encontram o seu espaço, escolhem o serviço, o profissional e a hora. A marcação chega diretamente à sua agenda."
              />

              <ol className="space-y-3">
                {["Encontra o seu espaço", "Escolhe o serviço", "Escolhe o profissional", "Escolhe o dia e a hora"].map(
                  (step, index) => (
                    <li
                      key={step}
                      className="flex items-center gap-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-5"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-secondary)] text-sm font-semibold tabular-nums text-[var(--brand-text)]">
                        {index + 1}
                      </span>
                      <span className="text-[17px] font-medium">{step}</span>
                    </li>
                  ),
                )}
                <li className="flex items-center gap-5 rounded-2xl bg-[var(--brand)] px-6 py-5 text-white">
                  <CalendarDays aria-hidden="true" className="h-9 w-9 shrink-0 p-1.5" />
                  <span className="text-[17px] font-semibold">A marcação aparece na sua agenda</span>
                </li>
              </ol>
            </div>
          </section>
        )}

        {/* PARA QUEM */}
        <section
          id="para-quem"
          aria-labelledby="para-quem-titulo"
          className="scroll-mt-16 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-20 sm:px-6 sm:py-28"
        >
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              eyebrow="Para quem"
              title={<span id="para-quem-titulo">Feito para negócios que trabalham por marcação.</span>}
              text="Barbearias, salões, estúdios de nails, spas e muitos outros espaços onde cada hora conta."
            />

            <ul className="mt-14 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
              {BUSINESS_CATEGORIES.map((category) => (
                <li key={category} className="group">
                  <div className="overflow-hidden rounded-2xl bg-[var(--surface-secondary)]">
                    <Image
                      src={categoryImage(category)}
                      alt=""
                      width={320}
                      height={320}
                      sizes="(min-width: 1024px) 180px, (min-width: 640px) 33vw, 50vw"
                      className="aspect-square w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  </div>
                  <p className="mt-3 text-[15px] font-medium">{category}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* CONFIANÇA */}
        <section aria-labelledby="confianca-titulo" className="px-5 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              eyebrow="Confiança"
              title={<span id="confianca-titulo">Os dados do seu negócio continuam seus.</span>}
            />

            <ul className="mt-14 grid gap-10 md:grid-cols-3">
              <TrustItem icon={KeyRound} title="Acesso por conta">
                Entre com email e palavra-passe, ou com a sua conta Google.
              </TrustItem>
              <TrustItem icon={UsersRound} title="Cada um no seu papel">
                O dono gere o espaço; a equipa vê o que precisa para atender.
              </TrustItem>
              <TrustItem icon={ShieldCheck} title="Regras claras">
                Os{" "}
                <Link href="/termos" className="font-medium text-[var(--foreground)] underline underline-offset-4 hover:text-[var(--brand-text)]">
                  termos de utilização
                </Link>{" "}
                e a{" "}
                <Link
                  href="/termos/privacidade"
                  className="font-medium text-[var(--foreground)] underline underline-offset-4 hover:text-[var(--brand-text)]"
                >
                  política de privacidade
                </Link>{" "}
                explicam o que fazemos com os dados.
              </TrustItem>
            </ul>
          </div>
        </section>

        {/* FECHO */}
        <section className="px-5 pb-20 sm:px-6 sm:pb-28">
          <div className="mx-auto max-w-6xl rounded-[32px] bg-[var(--brand)] px-6 py-16 text-center text-white sm:px-12 sm:py-20">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-5xl">
              Organize o seu negócio com o {SITE_NAME}.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-pretty text-white/80">
              Crie a conta do seu espaço e tenha agenda, clientes e pagamentos no mesmo sítio.
            </p>
            <div className="mt-10 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Link
                href="/cadastro"
                className="group inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[var(--brand-deep)] transition-colors duration-200 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Criar conta
                <ArrowRight
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                />
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/35 px-6 text-[15px] font-semibold text-white transition-colors duration-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Já tenho conta
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] px-5 py-10 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <BrandLogo size={26} />
          <nav aria-label="Rodapé" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[var(--muted)]">
            <Link href="/termos" className="hover:text-[var(--foreground)]">
              Termos de utilização
            </Link>
            <Link href="/termos/privacidade" className="hover:text-[var(--foreground)]">
              Política de privacidade
            </Link>
            <Link href="/login" className="hover:text-[var(--foreground)]">
              Entrar
            </Link>
          </nav>
          <p className="text-sm text-[var(--muted)]">© {new Date().getFullYear()} Naus</p>
        </div>
      </footer>
    </div>
  );
}

function TrustItem({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <li>
      <Icon aria-hidden="true" className="h-6 w-6 text-[var(--brand-text)]" strokeWidth={1.75} />
      <h3 className="mt-5 text-lg font-semibold tracking-[-0.01em]">{title}</h3>
      <p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">{children}</p>
    </li>
  );
}
