import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, type AuthUser } from "@/lib/auth";

/*
 * Equipa, Galeria e Finanças são só do dono. O proxy.ts já manda o profissional para o
 * painel pelo perfil do token, que lá não se valida; aqui o perfil vem da API, a cada pedido
 * de uma destas páginas. As rotas /api que elas usam voltam a verificar (requireOwner).
 *
 * Um layout não volta a correr ao navegar entre as páginas que ficam debaixo dele, mas aqui
 * são todas do dono: quem chegou a uma pode estar nas outras.
 */
export default async function OwnerOnlyLayout({ children }: { children: ReactNode }) {
  let user: AuthUser | null;
  try {
    user = await getCurrentUser();
  } catch {
    // Sem resposta da API: na dúvida, a página não abre.
    redirect("/dashboard");
  }

  if (!user) redirect("/login");
  if (user.role !== "OWNER") redirect("/dashboard");

  return children;
}
