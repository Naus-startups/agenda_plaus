"use client";

import { CalendarDays, Check, Clock } from "lucide-react";

export interface HoursForm {
  openingTime: string;
  closingTime: string;
  workingDays: number[];
  slotInterval: number;
  rules: string;
}

interface BusinessHoursProps {
  hours: HoursForm;
  setHours: React.Dispatch<
    React.SetStateAction<HoursForm>
  >;
}

/* Índices do getDay() do JavaScript: 0 = domingo. */
const DAYS = [
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
  { value: 6, label: "Sáb" },
  { value: 0, label: "Dom" },
];

// "Seg a Sex" para dias seguidos, senão a lista: o resumo por baixo dos dias.
function describeDays(values: number[]): string {
  const labels = DAYS.filter((day) => values.includes(day.value)).map((day) => day.label);
  if (labels.length === 0) return "nenhum";
  const positions = DAYS.map((day, index) => (values.includes(day.value) ? index : -1)).filter((index) => index >= 0);
  const consecutive = positions.every((position, index) => index === 0 || position === positions[index - 1] + 1);
  return consecutive && labels.length > 2 ? `${labels[0]} a ${labels[labels.length - 1]}` : labels.join(", ");
}

const LABEL = "mb-2 block text-[13px] font-medium text-[var(--muted)]";
const FIELD =
  "h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 text-[15px] outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10";

export function BusinessHours({
  hours,
  setHours,
}: BusinessHoursProps) {
  function toggleDay(day: number) {
    setHours((current) => ({
      ...current,
      workingDays:
        current.workingDays.includes(day)
          ? current.workingDays.filter(
              (item) => item !== day,
            )
          : [
              ...current.workingDays,
              day,
            ].sort((a, b) => a - b),
    }));
  }

  const invalidRange =
    hours.openingTime &&
    hours.closingTime &&
    hours.openingTime >=
      hours.closingTime;

  const openDays = hours.workingDays;
  const closedDays = DAYS.filter((day) => !openDays.includes(day.value)).map((day) => day.value);

  /*
   * O intervalo entre agendamentos e as regras não têm onde ser guardados na API
   * (app/api/business/route.ts ignora-os), por isso não se mostram: um campo que não
   * guarda fazia parecer que as definições não ficavam gravadas.
   */
  return (
    <div className="space-y-6">
      {/* HORÁRIO */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <header className="flex items-start gap-3 border-b border-[var(--border)] px-6 py-5">
          <Clock size={20} className="mt-0.5 text-[var(--muted)]" />
          <div>
            <h2 className="text-[17px] font-semibold">Horário de funcionamento</h2>
            <p className="mt-1 text-[13px] text-[var(--muted)]">O mesmo horário vale para todos os dias abertos.</p>
          </div>
        </header>

        <div className="grid gap-5 p-6 sm:grid-cols-2">
          <div>
            <label htmlFor="openingTime" className={LABEL}>
              Abre às
            </label>
            <input
              id="openingTime"
              type="time"
              value={hours.openingTime}
              onChange={(event) => setHours((current) => ({ ...current, openingTime: event.target.value }))}
              className={FIELD}
            />
          </div>

          <div>
            <label htmlFor="closingTime" className={LABEL}>
              Fecha às
            </label>
            <input
              id="closingTime"
              type="time"
              value={hours.closingTime}
              onChange={(event) => setHours((current) => ({ ...current, closingTime: event.target.value }))}
              className={FIELD}
            />
          </div>

          {invalidRange && (
            <p className="text-[13px] text-red-600 sm:col-span-2">A hora de fecho tem de ser depois da hora de abertura.</p>
          )}
        </div>
      </section>

      {/* DIAS */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <header className="flex items-start gap-3 border-b border-[var(--border)] px-6 py-5">
          <CalendarDays size={20} className="mt-0.5 text-[var(--muted)]" />
          <div>
            <h2 className="text-[17px] font-semibold">Dias de funcionamento</h2>
            <p className="mt-1 text-[13px] text-[var(--muted)]">Toque num dia para o abrir ou fechar. Nos dias fechados ninguém pode marcar.</p>
          </div>
        </header>

        <div className="p-6">
          <div className="flex flex-wrap gap-2">
            {DAYS.map((day) => {
              const active = openDays.includes(day.value);

              return (
                <button
                  key={day.value}
                  type="button"
                  role="switch"
                  aria-checked={active}
                  aria-label={`${day.label}: ${active ? "aberto" : "fechado"}`}
                  onClick={() => toggleDay(day.value)}
                  className={`flex h-11 min-w-[72px] items-center justify-center gap-1.5 rounded-xl border px-4 text-[15px] font-medium transition active:scale-[0.97] ${
                    active
                      ? "border-primary bg-primary text-white"
                      : "border-[var(--border)] bg-[var(--background)] text-[var(--muted)] hover:bg-[var(--surface-secondary)]"
                  }`}
                >
                  {active && <Check size={15} strokeWidth={2.5} />}
                  {day.label}
                </button>
              );
            })}
          </div>

          {openDays.length === 0 ? (
            <p className="mt-4 text-[13px] text-red-600">Escolha pelo menos um dia, senão não será possível agendar.</p>
          ) : (
            <p className="mt-4 text-[15px] text-[var(--foreground)]">
              Aberto: <span className="font-semibold">{describeDays(openDays)}</span>
              {closedDays.length > 0 && (
                <>
                  <span className="text-[var(--muted)]"> · Fechado: </span>
                  <span className="font-semibold text-[var(--muted)]">{describeDays(closedDays)}</span>
                </>
              )}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
