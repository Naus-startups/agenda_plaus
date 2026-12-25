"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";

import { AuthHeader, AuthShell } from "@/components/auth/AuthShell";
import { AuthButton, FormAlert, PasswordField } from "@/components/auth/fields";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { postPasswordReset } from "@/lib/password-reset-client";
import { refreshVerificationStatus } from "@/lib/verification-client";

/*
 * O destino do link do e-mail (?token=…). Abrir a página não gasta o link: o código só segue,
 * com a palavra-passe nova, quando a pessoa envia o formulário, e quem o valida é a API.
 */
type View = { name: "form" } | { name: "done"; customer: boolean } | { name: "refused"; message: string };

const MIN_LENGTH = 8;
const LINK_REFUSED = ["RESET_TOKEN_INVALID", "RESET_TOKEN_USED", "RESET_TOKEN_EXPIRED"];

export default function ResetPasswordPage() {
  const [view, setView] = useState<View>({ name: "form" });
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < MIN_LENGTH) return setError("A palavra-passe deve ter pelo menos 8 caracteres.");
    if (password !== confirmation) return setError("As palavras-passe não coincidem.");

    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) return setView({ name: "refused", message: "Falta o código do link. Abre-o de novo a partir do e-mail ou pede um novo." });

    setSaving(true);
    setError("");
    const result = await postPasswordReset("confirm", { token, newPassword: password });
    setSaving(false);

    const refused = LINK_REFUSED.includes(result.code ?? "");
    if (!result.ok && !refused) return setError(result.message);

    // O link já não serve: o código sai do endereço e do histórico.
    window.history.replaceState({}, document.title, window.location.pathname);
    setPassword("");
    setConfirmation("");
    if (refused) return setView({ name: "refused", message: result.message });
    setView({ name: "done", customer: result.role === "CUSTOMER" });
    refreshVerificationStatus();
  }

  return (
    <AuthShell>
      {view.name === "form" && (
        <>
          <AuthHeader
            title="Escolhe uma nova palavra-passe"
            description="Depois de a mudares, a tua conta sai de todos os dispositivos e entras com a palavra-passe nova."
          />
          {error && <FormAlert>{error}</FormAlert>}
          <form onSubmit={submit} noValidate className="space-y-5">
            <PasswordField
              id="new-password"
              label="Nova palavra-passe"
              hint="Mínimo de 8 caracteres"
              autoComplete="new-password"
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={saving}
            />
            <PasswordField
              id="confirm-password"
              label="Confirmar palavra-passe"
              autoComplete="new-password"
              maxLength={128}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              disabled={saving}
            />
            <AuthButton type="submit" loading={saving} className="w-full">
              Guardar nova palavra-passe
            </AuthButton>
          </form>
        </>
      )}

      {view.name === "done" && (
        <>
          <AuthHeader
            title="Palavra-passe alterada"
            description={view.customer ? "Volta à app Agenda+ e entra com a palavra-passe nova." : "Já podes entrar com a palavra-passe nova."}
          />
          {!view.customer && (
            <Link
              href="/login"
              className="flex h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Entrar na minha conta
            </Link>
          )}
        </>
      )}

      {view.name === "refused" && (
        <>
          <AuthHeader title="Não foi possível usar este link" description={view.message} />
          <ForgotPasswordForm />
        </>
      )}
    </AuthShell>
  );
}
