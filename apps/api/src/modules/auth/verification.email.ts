/*
 * The verification emails. Tables and inline styles because that is what mail clients
 * (Outlook, Gmail) render reliably; the brand is drawn in text, since images are often blocked.
 */
const BRAND = "#1451D6";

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
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

function singleLine(text: string, max: number): string {
  return text.replace(/[\p{Cc}\p{Cf}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

// Anyone can sign up with someone else's address and any "name", so the name must not be able
// to carry a message or a link: only a first name made of letters is used.
export function greetingName(name: string): string {
  const first = singleLine(name, 120).split(" ")[0] ?? "";
  return /^[\p{L}\p{M}'’-]{1,30}$/u.test(first) ? first : "";
}

export function verificationEmail(input: VerificationEmailInput): { subject: string; html: string; text: string } {
  const name = greetingName(input.name);
  const greeting = name ? `Olá, ${name}!` : "Olá!";
  const business = singleLine(input.businessName ?? "", 80) || "um espaço";

  const intro = {
    register: "A tua conta no Agenda+ foi criada. Falta só um passo: introduz este código para confirmares que o endereço de e-mail é teu.",
    employee: `O espaço ${business} adicionou-te à equipa no Agenda+. Para poderes entrar, introduz primeiro este código, que confirma que o endereço de e-mail é teu.`,
    "email-changed": "Este endereço foi indicado como o novo e-mail de uma conta do Agenda+. Introduz este código para confirmares que é teu.",
  }[input.kind];

  const after = {
    register: "Depois entra com o e-mail e a palavra-passe que escolheste no registo.",
    employee: "Depois entra com este e-mail e a palavra-passe inicial que o responsável do espaço te vai entregar. Se o código já tiver expirado, pede outro na mesma página.",
    "email-changed": "Depois entra com este e-mail e a tua palavra-passe.",
  }[input.kind];

  const subject = input.kind === "employee" ? "O teu código para entrares na equipa | Agenda+" : "O teu código de verificação | Agenda+";
  const validity = `Este código é válido durante ${input.validMinutes} minutos e só pode ser usado uma vez.`;
  const safety = "Não pediste este registo? Ignora esta mensagem: sem o código, ninguém consegue usar a conta com o teu e-mail. Nunca partilhes este código. O Agenda+ nunca to pede por telefone ou mensagem.";

  const text = [greeting, "", intro, "", `Código: ${input.code}`, "", validity, after, "", "Fechaste a página? Introduz o código aqui:", input.pageUrl, "", safety, "", "Agenda+"].join("\n");

  const page = escapeHtml(input.pageUrl);
  const html = `<!DOCTYPE html>
<html lang="pt-AO">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(subject)}</title>
<style>
@media (max-width: 480px) {
  .card { padding: 28px 20px !important; }
  .code { font-size: 30px !important; letter-spacing: 7px !important; text-indent: 7px !important; }
}
</style>
</head>
<body style="margin:0;padding:0;background:#f5f3f1;font-family:Figtree,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1b1917;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">O teu código é válido durante ${input.validMinutes} minutos.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f3f1;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td style="padding:0 4px 20px;font-size:24px;font-weight:700;letter-spacing:-0.02em;color:${BRAND};">Agenda+</td></tr>
<tr><td class="card" style="background:#ffffff;border:1px solid #e8e6e3;border-radius:16px;padding:36px 32px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:600;">${escapeHtml(greeting)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#45423e;">${escapeHtml(intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" class="code" style="background:#eef3fe;border:1px solid #cfdcfb;border-radius:12px;padding:22px 12px;font-family:Consolas,Menlo,'Courier New',monospace;font-size:36px;line-height:1;font-weight:700;letter-spacing:10px;text-indent:10px;color:${BRAND};">${input.code}</td></tr></table>
<p style="margin:24px 0 0;font-size:14px;line-height:1.6;color:#5b5753;"><strong>${escapeHtml(validity)}</strong> ${escapeHtml(after)}</p>
<p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#77746f;">Fechaste a página? <a href="${page}" style="color:${BRAND};">Introduz o código aqui</a>.</p>
</td></tr>
<tr><td style="padding:20px 4px 0;font-size:13px;line-height:1.6;color:#77746f;">${escapeHtml(safety)}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { subject, html, text };
}
