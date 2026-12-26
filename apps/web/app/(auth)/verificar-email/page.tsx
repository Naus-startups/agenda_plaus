"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CircleCheck, Loader2 } from "lucide-react";

import { AuthHeader, AuthShell } from "@/components/auth/AuthShell";
import { AuthButton, FormAlert, TextField } from "@/components/auth/fields";
import { TURNSTILE_PENDING, useTurnstile } from "@/components/auth/Turnstile";
import {
  fetchVerificationStatus,
  onVerificationRefresh,
  postVerification,
  refreshVerificationStatus,
  type VerificationResult,
  type VerificationStatus,
} from "@/lib/verification-client";

/*
 * Onde se escreve o código recebido por e-mail. Chega-se aqui do cadastro, do login recusado ou
 * do próprio e-mail (#email=…, para quem não tem esta página aberta; &equipa=1 é um funcionário sem login).
 * Quem valida o código é sempre a API. Confirmar não inicia sessão: leva ao login quem entra no
 * painel (dono e operador de caixa); o funcionário normal só vê que o e-mail ficou confirmado.
 *
 * ?token=… é o dos links enviados antes de haver códigos. Abrir a página não os confirma: há
 * antivírus e pré-visualizações que abrem os links dos e-mails sozinhos.
 */
type AccountKind = "customer" | "owner" | "cashier" | "staff";

function accountKind(result: { role?: string; loginEnabled?: boolean }): AccountKind {
  if (result.role === "CUSTOMER") return "customer";
  if (result.role !== "EMPLOYEE") return "owner";
  return result.loginEnabled === false ? "staff" : "cashier";
}

const VERIFIED_TEXT: Record<AccountKind, string> = {
  customer: "A tua conta está ativa. Volta à app Agenda+ e entra na tua conta.",
  owner: "A tua conta está ativa. Vamos levar-te para o início de sessão: entra com o e-mail e a palavra-passe da tua conta.",
  cashier: "O teu e-mail está confirmado. Vamos levar-te para o início de sessão: entra com este e-mail e a palavra-passe que o responsável do espaço te entregou.",
  staff: "A tua conta está verificada. Não precisas de fazer mais nada: já podes fechar esta página.",
};

type View =
  | { name: "loading" }
  | { name: "code"; status: VerificationStatus | null; email: string; employee: boolean; sendFailed: boolean }
  | { name: "confirm"; sending: boolean }
  | { name: "verified"; account: AccountKind }
  | { name: "used"; employee: boolean }
  | { name: "invalid"; message: string }
  | { name: "unavailable"; message: string };

const LOGIN_REDIRECT_MS = 3000;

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

    if (result.ok) setView({ name: "verified", account: accountKind(result) });
    else if (result.code === "VERIFICATION_TOKEN_USED") setView({ name: "used", employee: false });
    else if (result.code === "UNAVAILABLE" || result.code === "RATE_LIMITED") setView({ name: "unavailable", message: result.message });
    else setView({ name: "invalid", message: result.message });
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const params = new URLSearchParams(window.location.search);
    token.current = params.get("token") ?? "";
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const linkedEmail = hash.get("email")?.trim().toLowerCase() ?? "";

    void fetchVerificationStatus().then((status) =>
      setView(
        token.current
          ? { name: "confirm", sending: false }
          : { name: "code", status, email: linkedEmail, employee: hash.get("equipa") === "1", sendFailed: params.get("envio") === "falhou" },
      ),
    );
  }, []);

  // Confirmado: quem entra no painel segue para o login.
  const goToLogin = view.name === "verified" && (view.account === "owner" || view.account === "cashier");
  useEffect(() => {
    if (!goToLogin) return;
    const timer = window.setTimeout(() => window.location.replace("/login"), LOGIN_REDIRECT_MS);
    return () => window.clearTimeout(timer);
  }, [goToLogin]);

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

      {view.name === "code" && (
        <CodeForm
          initialStatus={view.status}
          linkedEmail={view.email}
          employee={view.employee}
          sendFailed={view.sendFailed}
          onVerified={(result) => {
            setView({ name: "verified", account: accountKind(result) });
          }}
          onUsed={() => {
            setView({ name: "used", employee: view.employee });
          }}
        />
      )}

      {view.name === "verified" && (
        <>
          <CircleCheck size={56} strokeWidth={1.75} aria-hidden="true" className="mb-5 text-emerald-600" />
          <AuthHeader
            title="E-mail confirmado"
            description={VERIFIED_TEXT[view.account]}
          />
          {goToLogin && (
            <Link href="/login" className={primaryLink}>
              Entrar na minha conta
            </Link>
          )}
        </>
      )}

      {view.name === "used" && (
        <>
          <AuthHeader
            title="Este e-mail já foi confirmado"
            description={view.employee ? "A tua conta já está verificada. Podes fechar esta página." : "Se já confirmaste o teu e-mail, basta entrares na tua conta."}
          />
          {!view.employee && (
            <Link href="/login" className={primaryLink}>
              Entrar na minha conta
            </Link>
          )}
        </>
      )}

      {view.name === "invalid" && (
        <>
          <AuthHeader title="Não foi possível verificar o e-mail" description={view.message} />
          <AuthButton type="button" className="w-full" onClick={() => window.location.replace("/verificar-email")}>
            Pedir um código
          </AuthButton>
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

// Segundos que faltam até `deadline` (relógio deste computador); 0 quando passou ou não há.
function useSecondsLeft(deadline: number | null): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (deadline === null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);

  return deadline === null ? 0 : Math.max(0, Math.ceil((deadline - now) / 1000));
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

// A API diz quantos segundos faltam, não a que horas acaba: o relógio daqui pode estar errado.
const deadlineIn = (seconds: number | null | undefined) => (seconds ? Date.now() + seconds * 1000 : null);

function CodeForm({
  initialStatus,
  linkedEmail,
  employee,
  sendFailed,
  onVerified,
  onUsed,
}: {
  initialStatus: VerificationStatus | null;
  linkedEmail: string;
  employee: boolean;
  sendFailed: boolean;
  onVerified: (result: VerificationResult) => void;
  onUsed: () => void;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [expiresAt, setExpiresAt] = useState(() => deadlineIn(initialStatus?.codeExpiresIn));
  const [resendAt, setResendAt] = useState(() => deadlineIn(initialStatus?.resendAvailableIn));
  const [typedEmail, setTypedEmail] = useState(linkedEmail);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"confirm" | "resend" | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(
    sendFailed ? { ok: false, message: "A tua conta foi criada, mas não foi possível enviar o e-mail. Pede um novo envio." } : null,
  );
  const codeRef = useRef<HTMLInputElement>(null);
  const turnstile = useTurnstile("resend-verification");

  // A conta que este browser tem por confirmar, a menos que o e-mail aberto seja de outra. Sem
  // ela (outro computador, um funcionário), a pessoa indica o endereço e não se sabe o prazo.
  const knownEmail = status?.pending && status.email && (!linkedEmail || linkedEmail === status.email) ? status.email : null;
  const email = knownEmail ?? typedEmail.trim().toLowerCase();

  const secondsLeft = useSecondsLeft(expiresAt);
  const resendIn = useSecondsLeft(resendAt);

  // Depois de um reenvio.
  useEffect(
    () =>
      onVerificationRefresh(() => {
        void fetchVerificationStatus().then((next) => {
          if (!next?.pending) return;
          setStatus(next);
          setExpiresAt(deadlineIn(next.codeExpiresIn));
          setResendAt(deadlineIn(next.resendAvailableIn));
        });
      }),
    [],
  );

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!email) return setNotice({ ok: false, message: "Indica o teu e-mail." });
    if (code.length !== 6) return setNotice({ ok: false, message: "Escreve os 6 números do código." });

    setBusy("confirm");
    setNotice(null);
    const result = await postVerification("confirm", { email, code });
    setBusy(null);

    if (result.ok) return onVerified(result);
    if (result.code === "VERIFICATION_CODE_USED") return onUsed();
    setNotice(result);
    // Sem resposta do servidor o código pode estar certo: fica escrito para tentar de novo.
    if (result.code !== "UNAVAILABLE") setCode("");
    if (result.code === "VERIFICATION_CODE_EXPIRED" || result.code === "VERIFICATION_ATTEMPTS_EXCEEDED") setExpiresAt(null);
    codeRef.current?.focus();
  }

  async function resend() {
    if (busy) return;
    if (!email) return setNotice({ ok: false, message: "Indica o teu e-mail." });
    // Só para um endereço escrito à mão; a conta deste browser já provou a palavra-passe.
    if (!knownEmail && !turnstile.ready) return setNotice({ ok: false, message: TURNSTILE_PENDING });

    setBusy("resend");
    setNotice(null);
    const result = await postVerification("resend", knownEmail ? {} : { email, ...(turnstile.token ? { turnstileToken: turnstile.token } : {}) });
    setBusy(null);
    turnstile.reset();
    setNotice(result);
    if (result.ok) {
      setCode("");
      codeRef.current?.focus();
      if (!knownEmail) setResendAt(deadlineIn(60));
    }
    if (knownEmail) refreshVerificationStatus();
  }

  return (
    <>
      <AuthHeader
        title="Verifica o teu e-mail"
        description={
          knownEmail ? (
            <>
              <span>Enviámos um código de 6 dígitos para</span>{" "}
              <strong className="break-all font-semibold text-[var(--foreground)]" data-no-translate>
                {knownEmail}
              </strong>
            </>
          ) : (
            "Indica o e-mail da tua conta e o código de 6 dígitos que recebeste. É válido durante 10 minutos."
          )
        }
      />

      {notice && <FormAlert tone={notice.ok ? "success" : "error"}>{notice.message}</FormAlert>}

      <form onSubmit={confirm} noValidate className="space-y-5">
        {!knownEmail && (
          <TextField
            id="verification-email"
            label="E-mail da conta"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="nome@exemplo.com"
            value={typedEmail}
            onChange={(event) => setTypedEmail(event.target.value)}
            disabled={busy !== null}
          />
        )}

        <div>
          <label htmlFor="verification-code" className="mb-1.5 block text-sm font-medium">
            Código de verificação
          </label>
          {/* Um só campo: o preenchimento automático e colar o código funcionam em todo o lado. */}
          <input
            ref={codeRef}
            id="verification-code"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            placeholder="••••••"
            aria-describedby="verification-code-time"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            disabled={busy === "confirm"}
            className="h-16 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] pl-[0.4em] text-center font-mono text-3xl font-semibold tracking-[0.4em] text-[var(--foreground)] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[var(--subtle)] hover:border-[var(--muted)] focus:border-primary focus:ring-[3px] focus:ring-primary/15 disabled:opacity-60"
          />
          <p id="verification-code-time" className="mt-2 text-[13px] text-[var(--muted)]">
            {!knownEmail ? (
              "Se o código já tiver expirado, pede outro."
            ) : secondsLeft > 0 ? (
              <>
                <span>O código expira em</span>{" "}
                <span className="font-semibold tabular-nums text-[var(--foreground)]">{clock(secondsLeft)}</span>
              </>
            ) : (
              "Não há nenhum código válido. Pede um novo."
            )}
          </p>
        </div>

        <AuthButton type="submit" loading={busy === "confirm"} disabled={busy !== null} className="w-full">
          Confirmar código
        </AuthButton>
      </form>

      {!knownEmail && <div className="mt-5">{turnstile.widget}</div>}

      <div className="mt-3">
        <AuthButton
          type="button"
          variant="secondary"
          className="w-full"
          loading={busy === "resend"}
          disabled={busy !== null || resendIn > 0}
          onClick={() => void resend()}
        >
          <span>Reenviar código</span>
          {resendIn > 0 && <span className="tabular-nums">({clock(resendIn)})</span>}
        </AuthButton>
      </div>

      <p className="mt-4 text-[13px] text-[var(--muted)]">Não encontras o e-mail? Vê também a pasta de spam.</p>
      {!employee && <BackToLogin />}
    </>
  );
}
