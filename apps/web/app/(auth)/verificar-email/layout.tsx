import type { Metadata } from "next";

// O endereço traz o código do e-mail: nem aparece nos motores de busca nem segue para outros sites.
export const metadata: Metadata = {
  title: "Verificar e-mail",
  description: "Confirme o endereço de e-mail da sua conta Agenda+.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function VerifyEmailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
