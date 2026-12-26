import type { StaffActivityDTO, StaffActivityType, StaffOperatorDTO } from "@slotix/types";
import {
  Banknote,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX,
  Coffee,
  KeyRound,
  LogIn,
  LogOut,
  Paperclip,
  UserPlus,
  UserRound,
  UserX,
  type LucideIcon,
} from "lucide-react";
import type { PaymentMethod } from "@/components/financeiro/finance-utils";

// Os métodos já chegam no formato do painel (ver fromApiMethod).
export type Operator = Omit<StaffOperatorDTO, "revenueByMethod"> & { revenueByMethod: Partial<Record<PaymentMethod, number>> };
export type ActivityEntry = Omit<StaffActivityDTO, "method"> & { method: PaymentMethod | null };

export const ACTIVITY_META: Record<StaffActivityType, { label: string; icon: LucideIcon }> = {
  LOGIN: { label: "Entrou no painel", icon: LogIn },
  LOGOUT: { label: "Saiu do painel", icon: LogOut },
  PAYMENT_RECEIVED: { label: "Recebeu um pagamento", icon: Banknote },
  PAYMENT_PROOF_ADDED: { label: "Anexou um comprovativo", icon: Paperclip },
  APPOINTMENT_CREATED: { label: "Criou um agendamento", icon: CalendarPlus },
  APPOINTMENT_CONFIRMED: { label: "Confirmou um agendamento", icon: CalendarCheck },
  APPOINTMENT_COMPLETED: { label: "Concluiu um agendamento", icon: CalendarCheck },
  APPOINTMENT_CANCELLED: { label: "Cancelou um agendamento", icon: CalendarX },
  APPOINTMENT_NO_SHOW: { label: "Marcou uma falta", icon: UserX },
  APPOINTMENT_RESCHEDULED: { label: "Reagendou", icon: CalendarClock },
  CLIENT_CREATED: { label: "Adicionou um cliente", icon: UserPlus },
  ABSENCE_STARTED: { label: "Ficou ausente", icon: Coffee },
  ABSENCE_ENDED: { label: "Voltou ao trabalho", icon: Coffee },
  BLOCK_CREATED: { label: "Bloqueou um horário", icon: CalendarX },
  BLOCK_REMOVED: { label: "Desbloqueou um horário", icon: CalendarCheck },
  PROFILE_UPDATED: { label: "Alterou o perfil", icon: UserRound },
  PASSWORD_CHANGED: { label: "Trocou a palavra-passe", icon: KeyRound },
  PASSWORD_RESET: { label: "Recuperou a palavra-passe por e-mail", icon: KeyRound },
  PASSWORD_SET_BY_OWNER: { label: "Palavra-passe nova gerada pelo dono", icon: KeyRound },
};

export const PERIODS = [
  { id: "today", label: "Hoje" },
  { id: "week", label: "Últimos 7 dias" },
  { id: "month", label: "Este mês" },
  { id: "previous", label: "Mês passado" },
] as const;
export type PeriodId = (typeof PERIODS)[number]["id"];

// Os dias do espaço, que é também o fuso em que a API os lê.
const TIME_ZONE = "Africa/Luanda";
const dayKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

export function periodRange(period: PeriodId, now: Date = new Date()): { from: string; to: string } {
  const today = dayKey(now);
  const [year, month, day] = today.split("-").map(Number);
  const key = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

  if (period === "week") return { from: key(year, month - 1, day - 6), to: today };
  if (period === "month") return { from: key(year, month - 1, 1), to: today };
  if (period === "previous") return { from: key(year, month - 2, 1), to: key(year, month - 1, 0) };
  return { from: today, to: today };
}

export function formatMoment(value: string): string {
  return new Intl.DateTimeFormat("pt-PT", { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}
export function formatTime(value: string): string {
  return new Intl.DateTimeFormat("pt-PT", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}
export function formatDay(value: string): string {
  return new Intl.DateTimeFormat("pt-PT", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long" }).format(new Date(value));
}

export function groupByDay(entries: ActivityEntry[]): { day: string; entries: ActivityEntry[] }[] {
  const groups: { day: string; entries: ActivityEntry[] }[] = [];
  for (const entry of entries) {
    const day = dayKey(new Date(entry.createdAt));
    const current = groups[groups.length - 1];
    if (current?.day === day) current.entries.push(entry);
    else groups.push({ day, entries: [entry] });
  }
  return groups;
}
