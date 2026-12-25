"use client";

import { type FormEvent, useState } from "react";

import { AuthButton, FormAlert, TextField } from "@/components/auth/fields";
import { postPasswordReset } from "@/lib/password-reset-client";

// Pede o link para escolher uma nova palavra-passe. A resposta é a mesma quer o endereço tenha
// conta, quer não.
export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) {
      setNotice({ ok: false, message: "Indica o teu e-mail." });
      return;
    }
    setSending(true);
    setNotice(null);
    setNotice(await postPasswordReset("request", { email: email.trim().toLowerCase() }));
    setSending(false);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {notice && <FormAlert tone={notice.ok ? "success" : "error"}>{notice.message}</FormAlert>}
      <TextField
        id="reset-email"
        label="E-mail da conta"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="nome@exemplo.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={sending}
      />
      <AuthButton type="submit" loading={sending} className="w-full">
        Enviar link
      </AuthButton>
    </form>
  );
}
