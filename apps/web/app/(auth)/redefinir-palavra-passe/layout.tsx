import type { Metadata } from "next";

// O endereço traz o código do e-mail: nem aparece nos motores de busca nem segue para outros sites.
export const metadata: Metadata = {
  title: "Nova palavra-passe",
  description: "Escolha uma nova palavra-passe para a sua conta Agenda+.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
