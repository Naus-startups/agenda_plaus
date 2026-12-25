import type { Metadata } from "next";
import Link from "next/link";

import { AuthHeader, AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Recuperar palavra-passe",
  description: "Peça um link para escolher uma nova palavra-passe da sua conta Agenda+.",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <AuthHeader
        title="Recuperar palavra-passe"
        description="Indica o e-mail da tua conta. Enviamos-te um link, válido durante 60 minutos, para escolheres uma nova palavra-passe. Se não o encontrares, vê também a pasta de spam."
      />
      <ForgotPasswordForm />
      <p className="mt-8 text-sm text-[var(--muted)]">
        Já te lembraste?{" "}
        <Link href="/login" className="font-medium text-[var(--brand-text)] underline-offset-4 hover:underline">
          Entrar
        </Link>
      </p>
    </AuthShell>
  );
}
