"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { AuthHeader, AuthShell } from "@/components/auth/AuthShell";
import { postVerification } from "@/lib/verification-client";
import { AuthButton, Divider, FormAlert, GoogleButton, PasswordField, TextField } from "@/components/auth/fields";
import { TURNSTILE_PENDING, useTurnstile } from "@/components/auth/Turnstile";

const EMAIL_NOT_VERIFIED =
  "O teu endereço de e-mail ainda não foi verificado. Enviámos uma mensagem para a tua caixa de entrada. Verifica o teu e-mail para continuares.";

// Os erros que o callback do Google devolve em ?error=.
const GOOGLE_ERRORS: Record<string, string> = {
  google_not_registered: "Esta conta Google ainda não está cadastrada no agenda+. Crie uma conta primeiro.",
  google: "Não foi possível entrar com o Google. Tente novamente.",
  google_config: "O login com Google ainda não está configurado corretamente no servidor.",
  google_cancelled: "O login com Google foi cancelado.",
  email_not_verified: EMAIL_NOT_VERIFIED,
};

// De onde se volta depois de escolher uma nova palavra-passe (?senha=).
const PASSWORD_CHANGED: Record<string, string> = {
  alterada: "Palavra-passe alterada. Já podes entrar com a palavra-passe nova.",
  "alterada-app": "Palavra-passe alterada. Volta à app Agenda+ e entra com a palavra-passe nova.",
};

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const [error, setError] = useState("");
  const [passwordChanged, setPasswordChanged] = useState("");

  // Conta por verificar: a API recusou a sessão e o aviso dá a opção de pedir outro e-mail.
  const [unverified, setUnverified] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState("");

  // Depois de várias palavras-passe erradas, a API passa a pedir a verificação anti-robôs.
  const [challenged, setChallenged] = useState(false);
  const turnstile = useTurnstile("login");

  // O navegador preenche sozinho o email e a palavra-passe guardados assim que a página abre
  // (por exemplo, logo a seguir ao logout). Campos só de leitura não são preenchidos; ao clicar
  // num deles libertamos os dois e o navegador mostra as contas guardadas para escolher.
  const [locked, setLocked] = useState(true);

  // Ao voltar com o botão "atrás", a página vem da cache com os valores antigos: limpa-os.
  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setEmail("");
      setPassword("");
      setLocked(true);
    }

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    if (code && GOOGLE_ERRORS[code]) setError(GOOGLE_ERRORS[code]);
    if (code === "email_not_verified") setUnverified(true);

    const changed = PASSWORD_CHANGED[new URLSearchParams(window.location.search).get("senha") ?? ""];
    if (changed) {
      setPasswordChanged(changed);
      // Só se mostra uma vez: ao atualizar a página já não aparece.
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setUnverified(false);
    setResendNotice("");

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setError("Preencha o email e a palavra-passe.");
      return;
    }

    if (challenged && !turnstile.ready) {
      setError(TURNSTILE_PENDING);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: cleanEmail, password, turnstileToken: turnstile.token ?? undefined }),
      });

      const data = await response.json().catch(() => null);

      if (data?.code === "TURNSTILE_REQUIRED") setChallenged(true);

      if (data?.code === "EMAIL_NOT_VERIFIED") {
        setError(data.error);
        setUnverified(true);
        turnstile.reset();
        setLoading(false);
        return;
      }

      if (!response.ok || !data) {
        throw new Error(data?.error || "Email ou palavra-passe incorretos.");
      }

      window.location.href = "/dashboard";
    } catch (error) {
      console.error("Erro ao fazer login:", error);

      setError(error instanceof Error ? error.message : "Não foi possível realizar o login.");
      // O token só serve uma vez.
      turnstile.reset();
      setLoading(false);
    }
  }

  async function resendVerification() {
    setResending(true);
    setResendNotice("");
    setResendNotice((await postVerification("resend")).message);
    setResending(false);
  }

  // mode=login: só entra se esta conta Google já estiver cadastrada no agenda+.
  function handleGoogleLogin() {
    setError("");
    setUnverified(false);
    setGoogleLoading(true);

    window.location.href = "/api/auth/google?mode=login";
  }

  const busy = loading || googleLoading;

  return (
    <AuthShell>
      <AuthHeader title="Entrar na sua conta" description="Use o email e a palavra-passe com que se registou." />

      {passwordChanged && !error && <FormAlert tone="success">{passwordChanged}</FormAlert>}

      {error && (
        <FormAlert>
          {error}
          {unverified && (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              <Link href="/verificar-email" className="font-semibold underline underline-offset-2">
                Introduzir código
              </Link>
              <button
                type="button"
                onClick={resendVerification}
                disabled={resending}
                className="font-semibold underline underline-offset-2 disabled:opacity-60"
              >
                Reenviar código
              </button>
            </div>
          )}
          {resendNotice && (
            <p role="status" className="mt-2 font-medium">
              {resendNotice}
            </p>
          )}
        </FormAlert>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <TextField
          id="email"
          label="Email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="nome@exemplo.com"
          autoComplete="email"
          inputMode="email"
          readOnly={locked}
          onFocus={() => setLocked(false)}
          disabled={busy}
        />

        <div>
          <PasswordField
            id="password"
            label="Palavra-passe"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            readOnly={locked}
            onFocus={() => setLocked(false)}
            disabled={busy}
          />
          <div className="mt-2 flex justify-end">
            <Link
              href="/recuperar-palavra-passe"
              className="rounded text-[13px] font-medium text-[var(--muted)] transition-colors duration-150 hover:text-[var(--brand-text)] focus-visible:text-[var(--brand-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Esqueceste-te da palavra-passe?
            </Link>
          </div>
        </div>

        {challenged && turnstile.widget}

        <AuthButton type="submit" loading={loading} disabled={googleLoading} className="w-full">
          {loading ? "A entrar..." : "Entrar"}
        </AuthButton>
      </form>

      <Divider />

      <GoogleButton onClick={handleGoogleLogin} loading={googleLoading} disabled={loading}>
        {googleLoading ? "A ligar ao Google..." : "Continuar com Google"}
      </GoogleButton>

      <p className="mt-8 text-sm text-[var(--muted)]">
        Ainda não tem uma conta?{" "}
        <Link href="/cadastro" className="font-medium text-[var(--brand-text)] hover:underline underline-offset-4">
          Criar conta
        </Link>
      </p>
    </AuthShell>
  );
}
