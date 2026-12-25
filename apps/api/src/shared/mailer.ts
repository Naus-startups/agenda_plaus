import { env } from "../config/env";

/*
 * Sending email through Resend (https://resend.com/docs/api-reference/emails/send-email).
 * One HTTP call, so no SDK: the key stays on this server and never reaches a client.
 */
const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 5_000;
const ATTEMPTS = 2;

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  // The same key makes Resend deliver once, however many times the call is repeated.
  idempotencyKey: string;
}

// Resend's reason (invalid key, unverified domain) belongs in the server log; the addresses
// it may quote don't.
function redactEmails(text: string): string {
  return text.replace(/[^\s@"'<>()]{1,64}@[^\s@"'<>()]{1,255}/g, "[email]").slice(0, 300);
}

// Whether Resend accepted the message. Never throws: an account isn't lost because the
// email provider is down — the caller reports it and the person asks for another email.
export async function sendEmail(message: EmailMessage): Promise<boolean> {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    console.error("[email] não enviado: RESEND_API_KEY e/ou EMAIL_FROM não estão configurados.");
    return false;
  }

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const response = await fetch(RESEND_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          "Idempotency-Key": message.idempotencyKey,
        },
        body: JSON.stringify({ from: env.EMAIL_FROM, to: [message.to], subject: message.subject, html: message.html, text: message.text }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) return true;

      const reason = redactEmails(await response.text().catch(() => ""));
      console.error(`[email] o Resend respondeu ${response.status}: ${reason}`);
      // A refusal (bad key, unverified domain, invalid address) won't change by insisting.
      if (response.status !== 429 && response.status < 500) return false;
    } catch (error) {
      console.error(`[email] o Resend não respondeu: ${error instanceof Error ? error.name : "erro desconhecido"}`);
    }
    if (attempt < ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}
