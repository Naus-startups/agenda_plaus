import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site";

// A página é "use client" e não pode exportar metadata; o título e a partilha vêm daqui.
export const metadata: Metadata = pageMetadata(
  "/cadastro",
  "Criar conta",
  "Crie a conta do seu espaço no agenda+: marcações, clientes, equipa e pagamentos num só lugar, para salões, barbearias, spas e estúdios.",
);

export default function CadastroLayout({ children }: { children: React.ReactNode }) {
  return children;
}
