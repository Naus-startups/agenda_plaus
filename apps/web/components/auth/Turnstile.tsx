"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AuthButton } from "@/components/auth/fields";

/*
 * O widget anti-robôs da Cloudflare (Turnstile). Só entrega um token; quem decide se é válido
 * é a API (apps/api/src/shared/turnstile.ts). Cada token dura 5 minutos e serve uma vez:
 * depois de um pedido recusado é preciso chamar reset().
 *
 * Sem NEXT_PUBLIC_TURNSTILE_SITE_KEY (a chave pública) o widget não existe.
 */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

// O formulário a que o token pertence; os mesmos nomes na API.
export type TurnstileAction = "register" | "login" | "resend-verification";

export const TURNSTILE_PENDING = "Confirma que não és um robô e tenta novamente.";

interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string | undefined;
  remove(widgetId: string): void;
}
const turnstileApi = () => (window as unknown as { turnstile?: TurnstileApi }).turnstile;

let loading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  const ready = turnstileApi();
  if (ready) return Promise.resolve(ready);

  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    const fail = () => {
      // Para se poder tentar de novo.
      script.remove();
      loading = null;
      reject(new Error("Turnstile indisponível"));
    };
    script.onload = () => {
      const api = turnstileApi();
      if (api) resolve(api);
      else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}

function TurnstileWidget({ siteKey, action, onToken, onRetry }: { siteKey: string; action: TurnstileAction; onToken: (token: string | null) => void; onRetry: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let widgetId: string | undefined;
    let gone = false;

    loadTurnstile()
      .then((api) => {
        if (gone || !container.current) return;
        widgetId = api.render(container.current, {
          sitekey: siteKey,
          action,
          theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
          // O formato largo precisa de 300px.
          size: container.current.clientWidth < 300 ? "compact" : "flexible",
          callback: (token: string) => {
            setFailed(false);
            onToken(token);
          },
          // A Cloudflare pede logo outro sozinha.
          "expired-callback": () => onToken(null),
          "error-callback": () => {
            onToken(null);
            setFailed(true);
            return true;
          },
        });
      })
      .catch(() => {
        if (!gone) setFailed(true);
      });

    return () => {
      gone = true;
      if (widgetId) turnstileApi()?.remove(widgetId);
      onToken(null);
    };
  }, [siteKey, action, onToken]);

  return (
    <div>
      <div ref={container} className="min-h-[65px]" />
      {failed && (
        <p role="alert" className="mt-2 text-[13px] text-[var(--muted)]">
          <span>Não foi possível carregar a verificação de segurança.</span>{" "}
          <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-2">
            Tentar novamente
          </button>
        </p>
      )}
    </div>
  );
}

export const turnstileEnabled = Boolean(SITE_KEY);

// Tempo para a pessoa ver o visto verde antes de a janela fechar.
const VERIFIED_PAUSE_MS = 700;

/*
 * A verificação numa janela por cima da página. Monta-se quando é precisa, por isso cada
 * abertura pede um token novo; `onVerified` é chamado uma vez, com o token.
 */
export function TurnstileDialog({ action, description, onVerified, onClose }: { action: TurnstileAction; description: string; onVerified: (token: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { token, widget } = useTurnstile(action);
  const verified = useRef(onVerified);

  useEffect(() => {
    verified.current = onVerified;
  });

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  useEffect(() => {
    if (!token) return;
    const timer = window.setTimeout(() => verified.current(token), VERIFIED_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [token]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="turnstile-title"
      aria-describedby="turnstile-description"
      className="m-auto w-[calc(100%-2rem)] max-w-[380px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--foreground)] shadow-xl backdrop:bg-black/60"
    >
      <h2 id="turnstile-title" className="text-xl font-semibold tracking-[-0.02em]">
        Confirma que não és um robô
      </h2>
      <p id="turnstile-description" className="mt-2 mb-5 text-[15px] leading-relaxed text-[var(--muted)]">
        {description}
      </p>
      {widget}
      <AuthButton type="button" variant="secondary" onClick={onClose} className="mt-5 w-full">
        Cancelar
      </AuthButton>
    </dialog>
  );
}

export interface TurnstileCheck {
  // Null até a Cloudflare aceitar a pessoa.
  token: string | null;
  // O formulário já pode ser enviado (tem token, ou o widget está desligado).
  ready: boolean;
  // Pede um token novo: o anterior foi gasto num pedido.
  reset: () => void;
  widget: ReactNode;
}

export function useTurnstile(action: TurnstileAction): TurnstileCheck {
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const reset = useCallback(() => {
    setToken(null);
    setAttempt((current) => current + 1);
  }, []);

  return {
    token,
    ready: !SITE_KEY || token !== null,
    reset,
    widget: SITE_KEY ? <TurnstileWidget key={attempt} siteKey={SITE_KEY} action={action} onToken={setToken} onRetry={reset} /> : null,
  };
}
