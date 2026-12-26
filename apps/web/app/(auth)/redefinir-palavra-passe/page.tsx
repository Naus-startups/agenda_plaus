"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

import { AuthHeader, AuthShell } from "@/components/auth/AuthShell";
import { AuthButton, FormAlert, PasswordField } from "@/components/auth/fields";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { postPasswordReset } from "@/lib/password-reset-client";

/*
 * O destino do link do e-mail (?token=…). Ao abrir, pergunta-se à API se o link ainda serve, e
 * só então aparece o formulário; isso não o gasta. O código é usado quando a pessoa envia a
 * palavra-passe nova.
 * Mudada a palavra-passe, segue-se para o login e esta página sai do histórico: o botão
 * "atrás" não volta a ela. Sem código no endereço também não se fica aqui.
 */
type View = { name: "loading" } | { name: "form" } | { name: "refused"; message: string };

const MIN_LENGTH = 8;
const LINK_REFUSED = ["RESET_TOKEN_INVALID", "RESET_TOKEN_USED", "RESET_TOKEN_EXPIRED"];

export default function ResetPasswordPage() {
  const [view, setView] = useState<View>({ name: "loading" });
  const started = useRef(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      window.location.replace("/recuperar-palavra-passe");
      return;
    }
    // Sem resposta do servidor mostra-se o formulário: ao enviar, a API volta a decidir.
    void postPasswordReset("check", { token }).then((result) => {
      if (LINK_REFUSED.includes(result.code ?? "")) {
        window.history.replaceState({}, document.title, window.location.pathname);
        setView({ name: "refused", message: result.message });
      } else setView({ name: "form" });
    });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < MIN_LENGTH) return setError("A palavra-passe deve ter pelo menos 8 caracteres.");
    if (password !== confirmation) return setError("As palavras-passe não coincidem.");

    const token = new URLSearchParams(window.location.search).get("token") ?? "";

    setSaving(true);
    setError("");
    const result = await postPasswordReset("confirm", { token, newPassword: password });

    if (result.ok) {
      // O botão fica ocupado até o login abrir. Os clientes entram na app, e o login di-lo.
      window.location.replace(`/login?senha=${result.role === "CUSTOMER" ? "alterada-app" : "alterada"}`);
      return;
    }
    setSaving(false);

    const refused = LINK_REFUSED.includes(result.code ?? "");
    if (!refused) return setError(result.message);

    // O link já não serve: o código sai do endereço e do histórico.
    window.history.replaceState({}, document.title, window.location.pathname);
    setPassword("");
    setConfirmation("");
    setView({ name: "refused", message: result.message });
  }

  return (
    <AuthShell>
      {view.name === "loading" && (
        <div role="status" className="flex items-center gap-3 text-[15px] text-[var(--muted)]">
          <Loader2 size={20} className="animate-spin" />
          A carregar...
        </div>
      )}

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

      {view.name === "refused" && (
        <>
          <AuthHeader title="Não foi possível usar este link" description={view.message} />
          <ForgotPasswordForm />
        </>
      )}
    </AuthShell>
  );
}
