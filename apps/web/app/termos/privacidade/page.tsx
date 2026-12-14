import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ArrowLeft, Mail, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { jsonLd, pageJsonLd, pageMetadata } from "@/lib/site";

const TITLE = "Política de Privacidade";
const DESCRIPTION =
  "Como o Agenda+ recolhe, usa e protege os dados do seu espaço e dos seus clientes, e como exercer os seus direitos.";

export const metadata: Metadata = pageMetadata("/termos/privacidade", TITLE, DESCRIPTION);

// A página e o caminho até ela (Schema.org); o texto legal não muda.
const PAGE_JSON_LD = pageJsonLd("/termos/privacidade", TITLE, DESCRIPTION);

export default function PrivacidadePage() {
  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(PAGE_JSON_LD) }} />
      {/* HEADER */}
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandLogo size={34} />

            <p className="text-xs font-medium text-[var(--muted)]">by NAUS Digital</p>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--muted)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-secondary)] hover:text-[var(--foreground)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao Agenda+
          </Link>
        </div>
      </header>

      {/* CONTENT */}
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
          {/* SIDEBAR */}
          <aside className="hidden lg:block">
            <div className="sticky top-8">
              <p className="mb-3 text-xs font-medium text-[var(--muted)]">
                Neste documento
              </p>

              <nav className="space-y-1 text-xs text-[var(--muted)]">
                <a
                  href="#responsavel"
                  className="block rounded-md px-2 py-1.5 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                >
                  Quem somos
                </a>

                <a
                  href="#dados"
                  className="block rounded-md px-2 py-1.5 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                >
                  Dados recolhidos
                </a>

                <a
                  href="#finalidade"
                  className="block rounded-md px-2 py-1.5 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                >
                  Finalidades
                </a>

                <a
                  href="#clientes"
                  className="block rounded-md px-2 py-1.5 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                >
                  Dados de clientes
                </a>

                <a
                  href="#seguranca"
                  className="block rounded-md px-2 py-1.5 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                >
                  Segurança
                </a>

                <a
                  href="#partilha"
                  className="block rounded-md px-2 py-1.5 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                >
                  Partilha
                </a>

                <a
                  href="#cookies"
                  className="block rounded-md px-2 py-1.5 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                >
                  Cookies
                </a>

                <a
                  href="#direitos"
                  className="block rounded-md px-2 py-1.5 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                >
                  Direitos
                </a>

                <a
                  href="#contacto"
                  className="block rounded-md px-2 py-1.5 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                >
                  Contacto
                </a>
              </nav>
            </div>
          </aside>

          {/* DOCUMENT */}
          <article className="min-w-0">
            {/* HERO */}
            <div className="mb-10 border-b border-[var(--border)] pb-10">
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--foreground)] text-[var(--background)]">
                <ShieldCheck className="h-5 w-5" />
              </div>

              <p className="mb-2 text-xs font-medium text-[var(--muted)]">
                NAUS Digital · Agenda+
              </p>

              <h1 className="text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">
                Política de Privacidade
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-6 text-[var(--muted)] sm:text-base">
                Esta Política de Privacidade explica como os dados são tratados
                quando você utiliza o Agenda+.
              </p>

              <p className="mt-4 text-xs text-[var(--muted)]">
                Última atualização: 27 de agosto de 2026
              </p>
            </div>

            <div className="space-y-10 text-sm leading-7 text-[var(--muted)]">
              <section id="responsavel">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">1. Quem somos</h2>

                <p className="mt-3">
                  O Agenda+ é uma plataforma desenvolvida e disponibilizada pela
                  NAUS Digital.
                </p>

                <p className="mt-3">
                  Esta Política explica, de forma transparente, quais
                  informações podem ser tratadas através da plataforma, por que
                  são utilizadas e quais medidas são adotadas para protegê-las.
                </p>
              </section>

              <section id="dados">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">2. Dados que podemos recolher</h2>

                <p className="mt-3">
                  Dependendo da forma como o Agenda+ é utilizado, podemos tratar
                  diferentes categorias de informações.
                </p>

                <h3 className="mt-6 font-semibold text-[var(--foreground)]">2.1. Dados de conta</h3>

                <p className="mt-3">
                  Podem incluir nome, endereço de email, número de telefone,
                  informações de autenticação e outros dados necessários para
                  criar e administrar uma conta.
                </p>

                <h3 className="mt-6 font-semibold text-[var(--foreground)]">2.2. Dados de utilização</h3>

                <p className="mt-3">
                  Podemos tratar informações relacionadas à utilização da
                  plataforma, como ações realizadas, funcionalidades utilizadas,
                  informações técnicas, endereço IP, navegador e informações
                  necessárias para segurança e funcionamento do serviço.
                </p>

                <h3 className="mt-6 font-semibold text-[var(--foreground)]">2.3. Dados introduzidos no sistema</h3>

                <p className="mt-3">
                  O estabelecimento pode inserir informações relacionadas às
                  suas operações, incluindo dados de clientes, profissionais,
                  serviços, agendamentos e outras informações necessárias para
                  utilização do Agenda+.
                </p>
              </section>

              <section id="finalidade">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">3. Como utilizamos os dados</h2>

                <p className="mt-3">Os dados podem ser utilizados para:</p>

                <ul className="mt-3 list-disc space-y-1 pl-5">
                  <li>fornecer e operar as funcionalidades do Agenda+;</li>

                  <li>criar e administrar contas;</li>

                  <li>permitir a gestão de clientes e agendamentos;</li>

                  <li>manter a segurança da plataforma;</li>

                  <li>
                    detectar e prevenir utilização abusiva ou fraudulenta;
                  </li>

                  <li>melhorar a experiência e o funcionamento do serviço;</li>

                  <li>prestar suporte;</li>

                  <li>cumprir obrigações legais aplicáveis.</li>
                </ul>
              </section>

              <section id="clientes">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">4. Dados dos clientes dos estabelecimentos</h2>

                <p className="mt-3">
                  Quando um estabelecimento utiliza o Agenda+ para cadastrar e
                  gerir informações dos seus próprios clientes, o
                  estabelecimento permanece responsável por garantir que possui
                  autorização ou outra base legal adequada para realizar esse
                  tratamento.
                </p>

                <p className="mt-3">
                  O estabelecimento também é responsável por fornecer aos seus
                  clientes as informações e garantias exigidas pela legislação
                  aplicável ao tratamento desses dados.
                </p>
              </section>

              <section id="seguranca">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">5. Segurança</h2>

                <p className="mt-3">
                  A NAUS Digital adota medidas técnicas e organizacionais destinadas a
                  proteger os dados contra acesso não autorizado, perda,
                  alteração, divulgação indevida ou destruição.
                </p>

                <p className="mt-3">
                  Entretanto, nenhum serviço online pode garantir segurança
                  absoluta. Por isso, também é importante que os utilizadores
                  protejam suas credenciais e utilizem senhas fortes e
                  confidenciais.
                </p>
              </section>

              <section id="partilha">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">6. Partilha de dados</h2>

                <p className="mt-3">
                  Os dados poderão ser tratados por fornecedores que prestem
                  serviços necessários ao funcionamento do Agenda+, como
                  infraestrutura tecnológica, armazenamento, autenticação,
                  segurança e outros serviços essenciais.
                </p>

                <p className="mt-3">
                  Esses fornecedores somente deverão ter acesso às informações
                  necessárias para prestar os serviços correspondentes, de
                  acordo com as condições aplicáveis.
                </p>

                <p className="mt-3">
                  Também poderemos divulgar informações quando isso for
                  necessário para cumprir uma obrigação legal, proteger direitos
                  ou segurança, ou responder a solicitações legítimas das
                  autoridades competentes.
                </p>
              </section>

              <section id="cookies">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">7. Cookies e tecnologias semelhantes</h2>

                <p className="mt-3">
                  O Agenda+ pode utilizar cookies ou tecnologias semelhantes para
                  manter sessões, garantir segurança, guardar preferências e
                  melhorar o funcionamento da plataforma.
                </p>

                <p className="mt-3">
                  Algumas tecnologias podem ser essenciais para que determinadas
                  funcionalidades funcionem corretamente.
                </p>
              </section>

              <section>
                <h2 className="text-lg font-semibold text-[var(--foreground)]">8. Retenção dos dados</h2>

                <p className="mt-3">
                  Os dados serão mantidos pelo período necessário para cumprir
                  as finalidades descritas nesta Política, fornecer o serviço,
                  cumprir obrigações legais, resolver conflitos e proteger os
                  interesses legítimos aplicáveis.
                </p>
              </section>

              <section id="direitos">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">9. Direitos dos titulares</h2>

                <p className="mt-3">
                  Dependendo da legislação aplicável, os titulares dos dados
                  poderão possuir direitos relacionados aos seus dados pessoais,
                  incluindo solicitar acesso, correção, atualização ou
                  eliminação dos dados, bem como exercer outros direitos
                  previstos pela legislação aplicável.
                </p>

                <p className="mt-3">
                  Solicitações relacionadas a dados devem ser encaminhadas
                  através do nosso contacto oficial.
                </p>
              </section>

              <section>
                <h2 className="text-lg font-semibold text-[var(--foreground)]">10. Dados de menores</h2>

                <p className="mt-3">
                  O Agenda+ não foi concebido especificamente para recolher dados
                  de menores sem a participação ou autorização adequada dos
                  responsáveis, quando exigida pela legislação aplicável.
                </p>
              </section>

              <section>
                <h2 className="text-lg font-semibold text-[var(--foreground)]">11. Alterações desta Política</h2>

                <p className="mt-3">
                  Esta Política poderá ser atualizada periodicamente para
                  refletir alterações no Agenda+, nos processos de tratamento de
                  dados ou na legislação aplicável.
                </p>

                <p className="mt-3">A versão mais recente será disponibilizada nesta página.</p>
              </section>

              <section id="contacto">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-7">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--foreground)] text-[var(--background)]">
                    <Mail className="h-[18px] w-[18px]" />
                  </div>

                  <h2 className="mt-4 text-lg font-semibold text-[var(--foreground)]">12. Contacto</h2>

                  <p className="mt-3">
                    Se tiver dúvidas, pedidos ou questões relacionadas com
                    privacidade e proteção de dados, entre em contacto com a
                    NAUS Digital.
                  </p>

                  <a
                    href="mailto:naus.digital.ao@gmail.com"
                    className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[var(--foreground)] underline underline-offset-4"
                  >
                    <Mail className="h-[18px] w-[18px]" />
                    naus.digital.ao@gmail.com
                  </a>
                </div>
              </section>
            </div>
          </article>
        </div>
      </div>

      {/* FOOTER */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-7 text-xs text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="mt-3">
            © {new Date().getFullYear()} NAUS Digital. Todos os direitos reservados.
          </p>

          <div className="flex gap-4">
            <Link href="/termos" className="hover:text-[var(--foreground)]">
              Termos de Utilização
            </Link>

            <Link
              href="/termos/privacidade"
              className="text-[var(--muted)] hover:text-[var(--foreground)]"
            >
              Política de Privacidade
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
