"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MailWarning } from "lucide-react";

import { AuthButton, PasswordField, TextField } from "@/components/auth/fields";
import {
  fetchVerificationStatus,
  onVerificationRefresh,
  postVerification,
  refreshVerificationStatus,
  type VerificationStatus,
} from "@/lib/verification-client";

/*
 * Barra "E-mail não verificado", na raiz da app: aparece em todas as páginas enquanto a conta
 * deste browser estiver por confirmar. Não tem botão de fechar nem guarda nada no browser. O
 * estado vem sempre do servidor (ao abrir, ao mudar de página e ao voltar ao separador), e só
 * sai quando ele diz que o e-mail foi confirmado.
 */
export function EmailVerificationBanner() {
  const pathname = usePathname();
  const barRef = useRef<HTMLElement>(null);

  const [status, setStatus] = useState<VerificationStatus | null>(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [changing, setChanging] = useState(false);

  const load = useCallback(
    () =>
      fetchVerificationStatus().then((next) => {
        if (next) setStatus(next);
      }),
    [],
  );

  useEffect(() => {
    void load();
  }, [load, pathname]);

  // Quem confirma o e-mail noutro separador vê a barra sair ao voltar a este.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    const stop = onVerificationRefresh(() => void load());
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      stop();
    };
  }, [load]);

  const pending = status?.pending === true;
  // A própria página já tem o código e o reenvio; aqui fica só a correção do endereço.
  const onVerificationPage = pathname === "/verificar-email";

  // A altura da barra, para o que está fixo no topo (botão do idioma) ficar abaixo dela.
  useEffect(() => {
    const bar = barRef.current;
    if (!pending || !bar) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty("--verification-bar", `${bar.offsetHeight}px`));
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--verification-bar");
    };
  }, [pending]);

  if (!pending) return null;

  async function resend() {
    setSending(true);
    setNotice(null);
    const result = await postVerification("resend");
    setNotice(result);
    setSending(false);
    refreshVerificationStatus();
  }

  return (
    <aside
      ref={barRef}
      aria-label="E-mail não verificado"
      className="sticky top-0 z-40 border-b border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-[#2a1f0a] dark:text-amber-100"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-3 sm:px-8 md:flex-row md:items-center">
        <div className="flex min-w-0 flex-1 gap-3">
          <MailWarning size={20} className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
          <div className="min-w-0 text-sm leading-snug">
            <p className="font-semibold">E-mail não verificado</p>
            <p className="mt-0.5">
              O teu endereço de e-mail ainda não foi confirmado. Verifica a tua caixa de entrada para desbloquear o acesso à tua conta.
            </p>
            {status?.email && (
              <p className="mt-0.5 break-all font-medium" data-no-translate>
                {status.email}
              </p>
            )}
            <p role="status" className={notice ? `mt-1.5 font-medium ${notice.ok ? "text-emerald-800 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}` : "sr-only"}>
              {notice?.message}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row md:shrink-0">
          {!onVerificationPage && (
            <>
              <Link
                href="/verificar-email"
                className="flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Introduzir código
              </Link>
              <AuthButton type="button" variant="secondary" loading={sending} onClick={resend}>
                Reenviar código
              </AuthButton>
            </>
          )}
          {status?.canChangeEmail && (
            <AuthButton type="button" variant="secondary" aria-expanded={changing} onClick={() => setChanging((open) => !open)}>
              Alterar e-mail
            </AuthButton>
          )}
        </div>
      </div>

      {changing && status?.canChangeEmail && (
        <ChangeEmailForm
          onCancel={() => setChanging(false)}
          onChanged={(message, ok) => {
            setChanging(false);
            setNotice({ ok, message });
            refreshVerificationStatus();
          }}
        />
      )}
    </aside>
  );
}

function ChangeEmailForm({ onCancel, onChanged }: { onCancel: () => void; onChanged: (message: string, ok: boolean) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Indica o novo e-mail e a tua palavra-passe.");
      return;
    }
    setSaving(true);
    setError("");
    const result = await postVerification("change-email", { email: email.trim().toLowerCase(), password });
    setSaving(false);
    if (result.ok) onChanged(result.message, !result.message.includes("não foi possível"));
    else setError(result.message);
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-6xl gap-3 px-5 pb-4 sm:px-8 md:grid-cols-[1fr_1fr_auto] md:items-end">
      <TextField
        id="verification-new-email"
        label="Novo e-mail"
        type="email"
        inputMode="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={saving}
      />
      <PasswordField
        id="verification-password"
        label="Palavra-passe da conta"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        disabled={saving}
      />
      <div className="flex gap-2">
        <AuthButton type="submit" loading={saving} className="flex-1">
          Guardar
        </AuthButton>
        <AuthButton type="button" variant="secondary" disabled={saving} onClick={onCancel}>
          Cancelar
        </AuthButton>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700 md:col-span-3 dark:text-red-300">
          {error}
        </p>
      )}
    </form>
  );
}
