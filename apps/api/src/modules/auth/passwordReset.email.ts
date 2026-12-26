import { emailLayout, greetingName } from "./email.layout";

export function passwordResetEmail(input: { name: string; link: string; validMinutes: number }): { subject: string; html: string; text: string } {
  const name = greetingName(input.name);
  const greeting = name ? `Olá, ${name}!` : "Olá!";
  const subject = "Escolhe uma nova palavra-passe | Agenda+";
  const intro = "Recebemos um pedido para mudar a palavra-passe da tua conta no Agenda+. Carrega no botão para escolheres uma nova.";
  const button = "Escolher nova palavra-passe";
  const validity = `Este link é válido durante ${input.validMinutes} minutos e só pode ser usado uma vez.`;
  const after = "Depois de a mudares, a tua conta sai de todos os dispositivos e entras com a palavra-passe nova.";
  const safety = "Não fizeste este pedido? Ignora esta mensagem: a tua palavra-passe continua a mesma. Não reencaminhes este e-mail, porque quem tiver o link consegue mudá-la.";

  const text = [greeting, "", intro, "", `${button}:`, input.link, "", validity, after, "", safety, "", "Agenda+"].join("\n");

  const html = emailLayout({
    subject,
    preview: "O link para escolheres uma nova palavra-passe.",
    title: "Escolhe uma nova palavra-passe.",
    greeting,
    intro,
    action: { button, link: input.link },
    validity,
    after,
    help: { text: "O botão não funciona? Abre este endereço no navegador:", linkText: input.link, link: input.link },
    safety,
    siteUrl: input.link,
  });

  return { subject, html, text };
}
