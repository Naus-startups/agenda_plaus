"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { AuthHeader, AuthShell } from "@/components/auth/AuthShell";
import { AuthButton, FormAlert, TextField } from "@/components/auth/fields";
import { fetchVerificationStatus, postVerification, refreshVerificationStatus } from "@/lib/verification-client";

/*
 * O destino do link do e-mail (?token=…) e do cadastro (sem token). Abrir a página não confirma
 * nada: há antivírus e pré-visualizações que abrem os links dos e-mails sozinhos. O código só é
 * enviado quando a pessoa carrega em "Confirmar e-mail", e quem o valida é a API.
 */
type View =
  | { name: "loading" }
  | { name: "confirm"; sending: boolean }
  | { name: "waiting"; sendFailed: boolean; known: boolean }
  | { name: "verified"; customer: boolean }
  | { name: "used" }
  | { name: "invalid"; message: string }
  | { name: "unavailable"; message: string };

const primaryLink =
  "flex h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export default function VerifyEmailPage() {
  const [view, setView] = useState<View>({ name: "loading" });
  const started = useRef(false);
  const token = useRef("");

  const confirm = useCallback(async () => {
    setView({ name: "confirm", sending: true });
    // Usado o código, sai do endereço; até lá fica, para se poder atualizar a página.
    window.history.replaceState({}, document.title, window.location.pathname);
    const result = await postVerification("confirm", { token: token.current });

    if (result.ok) setView({ name: "verified", customer: result.role === "CUSTOMER" });
    else if (result.code === "VERIFICATION_TOKEN_USED") setView({ name: "used" });
    else if (result.code === "UNAVAILABLE" || result.code === "RATE_LIMITED") setView({ name: "unavailable", message: result.message });
    else setView({ name: "invalid", message: result.message });

    refreshVerificationStatus();
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const params = new URLSearchParams(window.location.search);
    token.current = params.get("token") ?? "";

    void fetchVerificationStatus().then((status) =>
      setView(
        token.current
          ? { name: "confirm", sending: false }
          : { name: "waiting", sendFailed: params.get("envio") === "falhou", known: status?.pending === true },
      ),
    );
  }, []);

  return (
    <AuthShell>
      {view.name === "loading" && (
        <div role="status" className="flex items-center gap-3 text-[15px] text-[var(--muted)]">
          <Loader2 size={20} className="animate-spin" />
          A carregar...
        </div>
      )}

      {view.name === "confirm" && (
        <>
          <AuthHeader
            title="Confirma o teu e-mail"
            description="Carrega no botão para confirmares que este endereço de e-mail é teu e ativares a conta. Se não criaste uma conta no Agenda+, fecha esta página."
          />
          <AuthButton type="button" className="w-full" loading={view.sending} onClick={() => void confirm()}>
            Confirmar e-mail
          </AuthButton>
        </>
      )}

      {view.name === "waiting" && (
        <>
          <AuthHeader
            title="Verifica o teu e-mail"
            description="Abre a mensagem que te enviámos e carrega em «Verificar e-mail» e depois em «Confirmar e-mail» na página que abrir. O link é válido durante 24 horas. Se não a encontrares, vê também a pasta de spam."
          />
          {view.sendFailed && (
            <FormAlert>A tua conta foi criada, mas não foi possível enviar o e-mail. Pede um novo envio.</FormAlert>
          )}
          {!view.known && <ResendByEmail />}
          <BackToLogin />
        </>
      )}

      {view.name === "verified" && (
        <>
          <AuthHeader
            title="E-mail verificado"
            description={view.customer ? "A tua conta está ativa. Volta à app Agenda+ e entra na tua conta." : "A tua conta está ativa. Já podes entrar."}
          />
          {!view.customer && (
            <Link href="/login" className={primaryLink}>
              Entrar na minha conta
            </Link>
          )}
        </>
      )}

      {view.name === "used" && (
        <>
          <AuthHeader title="Este link já foi utilizado" description="Se já confirmaste o teu e-mail, basta entrares na tua conta." />
          <Link href="/login" className={primaryLink}>
            Entrar na minha conta
          </Link>
        </>
      )}

      {view.name === "invalid" && (
        <>
          <AuthHeader title="Não foi possível verificar o e-mail" description={view.message} />
          <ResendByEmail />
          <BackToLogin />
        </>
      )}

      {view.name === "unavailable" && (
        <>
          <AuthHeader title="Não foi possível verificar o e-mail" description={view.message} />
          <AuthButton type="button" className="w-full" onClick={() => void confirm()}>
            Tentar novamente
          </AuthButton>
        </>
      )}
    </AuthShell>
  );
}

function BackToLogin() {
  return (
    <p className="mt-8 text-sm text-[var(--muted)]">
      Já verificaste?{" "}
      <Link href="/login" className="font-medium text-[var(--brand-text)] underline-offset-4 hover:underline">
        Entrar
      </Link>
    </p>
  );
}

// Para quem abre o link noutro telemóvel ou computador, onde não se sabe de que conta se trata.
// A resposta é a mesma quer o endereço tenha conta, quer não.
function ResendByEmail() {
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
    setNotice(await postVerification("resend", { email: email.trim().toLowerCase() }));
    setSending(false);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {notice && <FormAlert tone={notice.ok ? "success" : "error"}>{notice.message}</FormAlert>}
      <TextField
        id="resend-email"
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
        Reenviar e-mail de verificação
      </AuthButton>
    </form>
  );
}
