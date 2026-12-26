"use client";

import { formatCurrency, methodMeta } from "@/components/financeiro/finance-utils";
import { ACTIVITY_META, formatDay, formatMoment, formatTime, groupByDay, type ActivityEntry } from "./activity-utils";

export function ActivityList({ entries, showNames }: { entries: ActivityEntry[]; showNames: boolean }) {
  return (
    <div className="space-y-6">
      {groupByDay(entries).map((group) => (
        <section key={group.day}>
          <h3 className="mb-2 text-xs font-semibold text-[var(--muted)] first-letter:uppercase" data-no-translate>
            {formatDay(group.entries[0].createdAt)}
          </h3>
          <ul className="divide-y divide-[var(--border)]">
            {group.entries.map((entry) => (
              <Entry key={entry.id} entry={entry} showName={showNames} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Entry({ entry, showName }: { entry: ActivityEntry; showName: boolean }) {
  // Um tipo novo da API, que esta versão do painel ainda não conheça, não parte a página.
  const { label, icon: Icon } = ACTIVITY_META[entry.type] ?? { label: entry.type, icon: ACTIVITY_META.PROFILE_UPDATED.icon };

  return (
    <li className="flex items-start gap-3 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-secondary)] text-[var(--muted)]">
        <Icon size={17} />
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium">{label}</p>
        {showName && <p className="text-xs text-[var(--muted)]" data-no-translate>{entry.userName}</p>}
        {entry.appointment && (
          <p className="mt-0.5 break-words text-xs text-[var(--muted)]" data-no-translate>
            {entry.appointment.clientName} · {entry.appointment.serviceName} · {formatMoment(entry.appointment.scheduledAt)}
          </p>
        )}
        {entry.details && <p className="mt-0.5 break-words text-xs text-[var(--muted)]" data-no-translate>{entry.details}</p>}
      </div>
      <div className="shrink-0 text-right">
        {entry.amount !== null && <p className="text-sm font-semibold tabular-nums">{formatCurrency(entry.amount)}</p>}
        {entry.method && <p className="text-xs text-[var(--muted)]">{methodMeta(entry.method).label}</p>}
        <time dateTime={entry.createdAt} className="text-xs tabular-nums text-[var(--muted)]">{formatTime(entry.createdAt)}</time>
      </div>
    </li>
  );
}
