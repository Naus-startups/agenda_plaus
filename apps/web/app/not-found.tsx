import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";

export const metadata: Metadata = {
  title: "Página não encontrada",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-1 flex-col bg-[var(--background)] text-[var(--foreground)]">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-5 sm:px-6">
        <Link href="/login" aria-label="agenda+ — voltar ao início">
          <BrandLogo size={34} />
        </Link>
      </header>

      <div className="flex flex-1 items-center justify-center px-5 py-16 sm:px-6">
        <div className="w-full max-w-md text-center">
          <p className="text-sm font-semibold tracking-[0.16em] text-blue-600 dark:text-blue-400">404</p>
          <h1 className="mt-3 text-3xl font-bold tracking-[-0.02em] sm:text-4xl">Página não encontrada</h1>
          <p className="mt-4 text-base leading-relaxed text-[var(--muted)]">
            O endereço que abriu não existe ou foi mudado. Verifique se está bem escrito, ou volte ao início
            para entrar no agenda+.
          </p>

          <Link
            href="/login"
            className="mt-8 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-base font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar ao início
          </Link>
        </div>
      </div>
    </main>
  );
}
