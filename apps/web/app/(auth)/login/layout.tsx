import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site";

// A página é "use client" e não pode exportar metadata; o título e a partilha vêm daqui.
export const metadata: Metadata = pageMetadata(
  "/login",
  "Entrar",
  "Entre no agenda+ e gira a agenda, os clientes, a equipa e os pagamentos do seu salão, barbearia ou estúdio.",
);

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
