import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site";

// A página é "use client" e não pode exportar metadata; o título e a partilha vêm daqui.
export const metadata: Metadata = pageMetadata(
  "/login",
  "Entrar",
  "Entre no Agenda+ para gerir os agendamentos, os clientes, a equipa e os pagamentos do seu negócio.",
);

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
