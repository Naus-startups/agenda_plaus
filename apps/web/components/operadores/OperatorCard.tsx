"use client";

import { useState } from "react";
import { Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { ClientAvatar } from "@/components/ui/ClientAvatar";
import { METHOD_ORDER, formatCurrency, methodMeta } from "@/components/financeiro/finance-utils";
import { formatMoment, type Operator } from "./activity-utils";

const smallButton =
  "inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold transition hover:bg-[var(--surface-secondary)] disabled:opacity-50";

/*
 * Um operador no período: o que recebeu, quando entrou e a palavra-passe. A que está em uso não
 * se mostra (só existe cifrada, sem volta): o dono vê quando mudou e pode gerar outra, com que
 * ele próprio também entra.
 */
export function OperatorCard({
  operator,
  selected,
  onSelect,
  onPasswordChanged,
}: {
  operator: Operator;
  selected: boolean;
  onSelect: () => void;
  onPasswordChanged: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [password, setPassword] = useState("");

  async function generatePassword() {
    setGenerating(true);
    try {
      const response = await fetch(`/api/professionals/${operator.professionalId}/password`, { method: "POST" });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.temporaryPassword) throw new Error(data?.error || "Não foi possível gerar uma nova senha.");
      setPassword(data.temporaryPassword);
      setAsking(false);
      onPasswordChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível gerar uma nova senha.");
    } finally {
      setGenerating(false);
    }
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(password);
      toast.success("Senha copiada.");
    } catch {
      toast.error("Não foi possível copiar a senha.");
    }
  }

  const methods = METHOD_ORDER.filter((method) => (operator.revenueByMethod[method] ?? 0) > 0);

  return (
    <article className={`flex flex-col rounded-2xl border bg-[var(--surface)] p-5 transition ${selected ? "border-primary ring-2 ring-primary/15" : "border-[var(--border)]"}`}>
      <div className="flex items-center gap-3">
        <ClientAvatar name={operator.name} src={operator.imageUrl} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold" data-no-translate>{operator.name}</h2>
          <p className="truncate text-xs text-[var(--muted)]" data-no-translate>{operator.email}</p>
        </div>
        {!operator.professionalId ? <Badge>Já não está na equipa</Badge> : !operator.emailVerified ? <Badge>Email por verificar</Badge> : !operator.active ? <Badge>Inativo</Badge> : null}
      </div>

      <p className="mt-4 text-xs font-medium text-[var(--muted)]">Faturou</p>
      <p className="mt-0.5 text-2xl font-semibold tabular-nums tracking-tight">{formatCurrency(operator.revenue)}</p>
      {methods.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-[var(--muted)]">
          {methods.map((method) => (
            <li key={method} className="flex justify-between gap-3">
              <span>{methodMeta(method).label}</span>
              <span className="tabular-nums">{formatCurrency(operator.revenueByMethod[method] ?? 0)}</span>
            </li>
          ))}
        </ul>
      )}

      <dl className="mt-4 grid grid-cols-3 gap-2 border-y border-[var(--border)] py-3 text-center">
        <Figure label="Pagamentos" value={operator.payments} />
        <Figure label="Entradas" value={operator.logins} />
        <Figure label="Ações" value={operator.actions} />
      </dl>

      <dl className="mt-3 space-y-1.5 text-xs">
        <div className="flex justify-between gap-3">
          <dt className="shrink-0 whitespace-nowrap text-[var(--muted)]">Última entrada</dt>
          <dd className="font-medium">{operator.lastLoginAt ? formatMoment(operator.lastLoginAt) : "Ainda sem registo"}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="shrink-0 whitespace-nowrap text-[var(--muted)]">Palavra-passe</dt>
          <dd className="text-right font-medium">
            {operator.passwordChange ? (
              <>
                <span>{operator.passwordChange.byOwner ? "Gerada por si em" : "Trocada pelo operador em"}</span> <span>{formatMoment(operator.passwordChange.at)}</span>
              </>
            ) : (
              "Sem mudanças registadas"
            )}
          </dd>
        </div>
      </dl>

      {password && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
          <p>Senha nova. Guarde-a agora: não volta a ser mostrada.</p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg bg-white px-3 py-2 text-sm font-semibold text-gray-900" data-no-translate>{password}</code>
            <button type="button" onClick={copyPassword} className={smallButton} aria-label="Copiar senha">
              <Copy size={14} />
            </button>
          </div>
        </div>
      )}

      {asking && (
        <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-xs leading-5">
          <p>A senha atual deixa de funcionar e o operador sai do painel em todos os aparelhos. Terá de lhe entregar a nova.</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={generatePassword} disabled={generating} className={smallButton}>
              {generating ? "A gerar..." : "Gerar nova senha"}
            </button>
            <button type="button" onClick={() => setAsking(false)} disabled={generating} className={smallButton}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        <button type="button" onClick={onSelect} aria-pressed={selected} className={smallButton}>
          {selected ? "Ver todos" : "Ver o que fez"}
        </button>
        {operator.professionalId && !asking && (
          <button type="button" onClick={() => setAsking(true)} className={smallButton}>
            <KeyRound size={14} />
            Nova senha
          </button>
        )}
      </div>
    </article>
  );
}

function Badge({ children }: { children: string }) {
  return <span className="shrink-0 rounded-full bg-[var(--surface-secondary)] px-2.5 py-1 text-[11px] font-medium text-[var(--muted)]">{children}</span>;
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-[11px] text-[var(--muted)]">{label}</dt>
      <dd className="text-base font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
