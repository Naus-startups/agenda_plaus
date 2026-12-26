import { emailLayout, greetingName, singleLine } from "./email.layout";

export type VerificationEmailKind = "register" | "employee" | "email-changed";

export interface VerificationEmailInput {
  kind: VerificationEmailKind;
  name: string;
  code: string;
  // Where the code can be typed.
  pageUrl: string;
  validMinutes: number;
  // Only for "employee": the space that created the account.
  businessName?: string;
  // False for an employee who only confirms the address and never signs in.
  loginEnabled: boolean;
}

export function verificationEmail(input: VerificationEmailInput): { subject: string; html: string; text: string } {
  const name = greetingName(input.name);
  const greeting = name ? `Olá, ${name}!` : "Olá!";
  const business = singleLine(input.businessName ?? "", 80);

  const intro = {
    register: "A tua conta no Agenda+ foi criada. Falta só um passo: introduz este código para confirmares que o endereço de e-mail é teu.",
    employee: `${business ? `O espaço ${business}` : "Um espaço"} adicionou-te à equipa no Agenda+. Introduz este código para confirmares que o endereço de e-mail é teu.`,
    "email-changed": "Este endereço foi indicado como o novo e-mail de uma conta do Agenda+. Introduz este código para confirmares que é teu.",
  }[input.kind];

  const after = {
    register: "Depois entra com o e-mail e a palavra-passe que escolheste no registo.",
    employee: input.loginEnabled
      ? "Depois entra com este e-mail e a palavra-passe inicial que o responsável do espaço te vai entregar. Se o código já tiver expirado, pede outro na mesma página."
      : "É só isto: não precisas de palavra-passe nem de iniciar sessão. Se o código já tiver expirado, pede outro na mesma página.",
    "email-changed": "Depois entra com este e-mail e a tua palavra-passe.",
  }[input.kind];

  const title = {
    register: "Verifica o teu e-mail.",
    employee: "Bem-vindo à equipa.",
    "email-changed": "Verifica o teu novo e-mail.",
  }[input.kind];

  const subject = input.kind === "employee" ? "O teu código para te juntares à equipa | Agenda+" : "O teu código de verificação | Agenda+";
  const validity = `Este código é válido durante ${input.validMinutes} minutos e só pode ser usado uma vez.`;
  const safety = "Não pediste este registo? Ignora esta mensagem: sem o código, ninguém consegue usar a conta com o teu e-mail. Nunca partilhes este código. O Agenda+ nunca to pede por telefone ou mensagem.";

  const text = [greeting, "", intro, "", `Código: ${input.code}`, "", validity, after, "", "Fechaste a página? Introduz o código aqui:", input.pageUrl, "", safety, "", "Agenda+"].join("\n");

  const html = emailLayout({
    subject,
    preview: `O teu código é válido durante ${input.validMinutes} minutos.`,
    title,
    greeting,
    intro,
    action: { code: input.code },
    validity,
    after,
    help: { text: "Fechaste a página?", linkText: "Introduz o código aqui", link: input.pageUrl },
    safety,
    siteUrl: input.pageUrl,
  });

  return { subject, html, text };
}
