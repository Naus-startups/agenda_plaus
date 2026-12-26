/*
 * The look of every account email: white page, one column, a large title, a single thing to do
 * and small print in grey. Tables and inline styles because that is what mail clients (Outlook,
 * Gmail) render reliably. The NAUS logo is an image of the site (apps/web/public), on its own
 * white background so it also reads in dark mode; clients that block images show its name. The
 * <style> block only adds what some clients support: narrow screens and dark mode.
 */
const BRAND = "#1451D6";
const FONT = "-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue','Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

export function singleLine(text: string, max: number): string {
  return text.replace(/[\p{Cc}\p{Cf}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

// Anyone can sign up with someone else's address and any "name", so the name must not be able
// to carry a message or a link: only a first name made of letters is used.
export function greetingName(name: string): string {
  const first = singleLine(name, 120).split(" ")[0] ?? "";
  return /^[\p{L}\p{M}'’-]{1,30}$/u.test(first) ? first : "";
}

export interface EmailLayoutInput {
  subject: string;
  // Shown by mail clients next to the subject, in the message list.
  preview: string;
  title: string;
  greeting: string;
  intro: string;
  // The one thing to do: a code to type or a button to press.
  action: { code: string } | { button: string; link: string };
  // The line in bold under it, and what comes next.
  validity: string;
  after: string;
  // For whoever lost the page, or whose button doesn't work.
  help: { text: string; linkText: string; link: string };
  safety: string;
  // Any address of the site; the links at the bottom go to its public pages.
  siteUrl: string;
}

export function emailLayout(input: EmailLayoutInput): string {
  const { action, help } = input;
  const origin = escapeHtml(new URL(input.siteUrl).origin);

  const main =
    "code" in action
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" class="panel code" style="background:#f5f5f7;border-radius:18px;padding:30px 12px;font-size:44px;line-height:1;font-weight:600;letter-spacing:10px;text-indent:10px;color:#1d1d1f;">${escapeHtml(action.code)}</td></tr></table>`
      : `<table role="presentation" align="center" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="${BRAND}" style="background:${BRAND};border-radius:980px;"><a href="${escapeHtml(action.link)}" style="display:inline-block;padding:15px 30px;font-size:17px;line-height:1.2;font-weight:500;color:#ffffff;text-decoration:none;border-radius:980px;">${escapeHtml(action.button)}</a></td></tr></table>`;

  return `<!DOCTYPE html>
<html lang="pt-AO">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(input.subject)}</title>
<style>
@media (max-width: 480px) {
  .title { font-size: 28px !important; }
  .code { font-size: 36px !important; letter-spacing: 7px !important; text-indent: 7px !important; }
}
@media (prefers-color-scheme: dark) {
  .page { background: #000000 !important; }
  .panel { background: #1d1d1f !important; }
  .title, .code, .strong, .brand { color: #f5f5f7 !important; }
  .text { color: #d2d2d7 !important; }
  .small { color: #98989d !important; }
  .line { border-color: #333336 !important; }
  .plus, .link { color: #6b9bff !important; }
}
</style>
</head>
<body class="page" style="margin:0;padding:0;background:#ffffff;font-family:${FONT};color:#1d1d1f;-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(input.preview)}</div>
<table role="presentation" class="page" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;">
<tr><td align="center" style="padding:48px 24px 40px;font-family:${FONT};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:500px;">
<tr><td align="center" style="padding:0 0 16px;"><img src="${origin}/naus-logo.png" width="192" height="139" alt="NAUS Digital" style="display:block;width:192px;height:139px;border:0;border-radius:18px;background:#ffffff;font-size:24px;line-height:139px;font-weight:700;color:#1d1d1f;text-align:center;"></td></tr>
<tr><td align="center" class="brand" style="padding:0 0 40px;font-size:21px;line-height:1;font-weight:600;letter-spacing:-0.02em;color:#1d1d1f;">Agenda<span class="plus" style="color:${BRAND};">+</span></td></tr>
<tr><td align="center" style="padding:0 0 28px;"><h1 class="title" style="margin:0;font-size:34px;line-height:1.15;font-weight:600;letter-spacing:-0.02em;color:#1d1d1f;">${escapeHtml(input.title)}</h1></td></tr>
<tr><td class="text" align="center" style="padding:0 0 32px;font-size:17px;line-height:1.5;color:#1d1d1f;">${escapeHtml(input.greeting)}<br>${escapeHtml(input.intro)}</td></tr>
<tr><td align="center" style="padding:0 0 32px;">${main}</td></tr>
<tr><td class="text" align="center" style="padding:0 0 16px;font-size:15px;line-height:1.5;color:#424245;"><span class="strong" style="font-weight:600;color:#1d1d1f;">${escapeHtml(input.validity)}</span><br>${escapeHtml(input.after)}</td></tr>
<tr><td class="text" align="center" style="padding:0 0 40px;font-size:15px;line-height:1.5;color:#424245;">${escapeHtml(help.text)}<br><a class="link" href="${escapeHtml(help.link)}" style="color:${BRAND};text-decoration:none;word-break:break-all;">${escapeHtml(help.linkText)}</a></td></tr>
<tr><td class="small line" align="center" style="border-top:1px solid #d2d2d7;padding:24px 0 0;font-size:12px;line-height:1.6;color:#6e6e73;">${escapeHtml(input.safety)}</td></tr>
<tr><td class="small" align="center" style="padding:16px 0 0;font-size:12px;line-height:1.6;color:#6e6e73;"><a class="small" href="${origin}/termos/privacidade" style="color:#6e6e73;text-decoration:underline;">Política de privacidade</a> &nbsp;|&nbsp; <a class="small" href="${origin}/termos" style="color:#6e6e73;text-decoration:underline;">Termos de utilização</a><br>© ${new Date().getFullYear()} Naus. Mensagem automática sobre a tua conta Agenda+.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
