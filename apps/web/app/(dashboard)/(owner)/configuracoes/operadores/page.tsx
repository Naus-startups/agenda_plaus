"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { ActivityList } from "@/components/operadores/ActivityList";
import { OperatorCard } from "@/components/operadores/OperatorCard";
import { PERIODS, periodRange, type ActivityEntry, type Operator, type PeriodId } from "@/components/operadores/activity-utils";

type ActivityPage = { entries: ActivityEntry[]; nextCursor: string | null };

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { credentials: "include", cache: "no-store", signal });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "Não foi possível carregar os dados.");
  return data as T;
}

const query = (period: PeriodId, userId: string | null) => new URLSearchParams({ ...periodRange(period), ...(userId ? { userId } : {}) });

/*
 * O que os operadores de caixa receberam e fizeram, só para o dono. Não está na barra lateral:
 * abre-se pelas Configurações.
 */
export default function OperadoresPage() {
  const [period, setPeriod] = useState<PeriodId>("today");
  const [userId, setUserId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [operators, setOperators] = useState<Operator[] | null>(null);
  const [activity, setActivity] = useState<ActivityPage | null>(null);
  const [error, setError] = useState("");
  const [loadedKey, setLoadedKey] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);

  const requestKey = `${period}#${userId ?? ""}#${reloadKey}`;
  const pending = loadedKey !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getJson<{ operators: Operator[] }>(`/api/operadores?${query(period, null)}`, controller.signal),
      getJson<ActivityPage>(`/api/operadores/atividade?${query(period, userId)}`, controller.signal),
    ])
      .then(([summary, page]) => {
        setOperators(summary.operators);
        setActivity(page);
        setError("");
        setLoadedKey(requestKey);
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught.message : "Não foi possível carregar os dados.");
        setLoadedKey(requestKey);
      });
    return () => controller.abort();
  }, [period, userId, requestKey]);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  async function loadMore() {
    if (!activity?.nextCursor || pending) return;
    const cursor = activity.nextCursor;
    setLoadingMore(true);
    try {
      const params = query(period, userId);
      params.set("cursor", cursor);
      const next = await getJson<ActivityPage>(`/api/operadores/atividade?${params}`);
      // Se entretanto se mudou de período ou de operador, esta página já não é da lista.
      setActivity((current) => (current?.nextCursor === cursor ? { entries: [...current.entries, ...next.entries], nextCursor: next.nextCursor } : current));
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Não foi possível carregar os dados.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 text-[var(--foreground)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/configuracoes" className="inline-flex items-center gap-2 text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]">
          <ArrowLeft size={17} />
          Configurações
        </Link>

        <div className="flex items-center gap-2">
          <select
            aria-label="Período"
            value={period}
            onChange={(event) => setPeriod(event.target.value as PeriodId)}
            className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium"
          >
            {PERIODS.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={refresh}
            disabled={pending}
            aria-label="Atualizar"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            <RefreshCw size={17} className={pending ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{error}</p>
          <button type="button" onClick={refresh} className="mt-2 font-semibold underline">Tentar novamente</button>
        </div>
      )}

      {!operators ? (
        !error && <p role="status" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">A carregar...</p>
      ) : operators.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">
          <p>Ainda não tem operadores de caixa.</p>
          <Link href="/equipe" className="mt-2 inline-block font-semibold text-[var(--brand-text)]">Adicionar na Equipa</Link>
        </div>
      ) : (
        <div className={`space-y-6 transition-opacity ${pending ? "opacity-60" : ""}`} aria-busy={pending}>
          <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
            {operators.map((operator) => (
              <OperatorCard
                key={operator.userId}
                operator={operator}
                selected={operator.userId === userId}
                onSelect={() => setUserId((current) => (current === operator.userId ? null : operator.userId))}
                onPasswordChanged={refresh}
              />
            ))}
          </div>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="mb-4 font-semibold">Atividade</h2>
            {!activity || activity.entries.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--muted)]">Sem atividade neste período.</p>
            ) : (
              <ActivityList entries={activity.entries} showNames={!userId} />
            )}
            {activity?.nextCursor && (
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore || pending}
                className="mt-4 w-full rounded-xl border border-[var(--border)] py-2.5 text-sm font-semibold transition hover:bg-[var(--surface-secondary)] disabled:opacity-50"
              >
                {loadingMore ? "A carregar..." : "Mostrar mais"}
              </button>
            )}
          </section>

          <p className="text-xs text-[var(--muted)]">O registo começou com esta página: o que foi feito antes não aparece aqui.</p>
        </div>
      )}
    </div>
  );
}
