import { escapeHtml, greetingName } from "./verification.email";

// Same look as the verification email (see there why tables and inline styles).
const BRAND = "#1451D6";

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

  const link = escapeHtml(input.link);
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
  .button { display: block !important; }
}
</style>
</head>
<body style="margin:0;padding:0;background:#f5f3f1;font-family:Figtree,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1b1917;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">O link para escolheres uma nova palavra-passe.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f3f1;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td style="padding:0 4px 20px;font-size:24px;font-weight:700;letter-spacing:-0.02em;color:${BRAND};">Agenda+</td></tr>
<tr><td class="card" style="background:#ffffff;border:1px solid #e8e6e3;border-radius:16px;padding:36px 32px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:600;">${escapeHtml(greeting)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#45423e;">${escapeHtml(intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<a class="button" href="${link}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;font-size:16px;font-weight:600;line-height:1;padding:16px 32px;border-radius:12px;text-align:center;">${button}</a>
</td></tr></table>
<p style="margin:24px 0 0;font-size:14px;line-height:1.6;color:#5b5753;"><strong>${escapeHtml(validity)}</strong> ${escapeHtml(after)}</p>
<p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#77746f;">O botão não funciona? Copia este endereço para o navegador:<br><a href="${link}" style="color:${BRAND};word-break:break-all;">${link}</a></p>
</td></tr>
<tr><td style="padding:20px 4px 0;font-size:13px;line-height:1.6;color:#77746f;">${escapeHtml(safety)}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { subject, html, text };
}
