import type { NotificationDTO } from "@slotix/types";
import { apiFetch } from "./api-client";

export async function listNotifications(): Promise<NotificationDTO[]> {
  return apiFetch<NotificationDTO[]>("/notifications");
}

export async function markNotificationRead(id: string): Promise<NotificationDTO> {
  return apiFetch<NotificationDTO>(`/notifications/${id}/read`, { method: "PATCH" });
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiFetch<{ updated: boolean }>("/notifications/read-all", { method: "PATCH" });
}

// Apaga uma notificação (deslizar para a esquerda → Apagar).
export async function deleteNotification(id: string): Promise<void> {
  await apiFetch<{ deleted: boolean }>(`/notifications/${id}`, { method: "DELETE" });
}

// "Limpar tudo": a lista fica vazia no servidor, não só lida.
export async function deleteAllNotifications(): Promise<void> {
  await apiFetch<{ deleted: boolean }>("/notifications", { method: "DELETE" });
}

export type NotificationLink = Pick<NotificationDTO, "type"> & Partial<Pick<NotificationDTO, "appointmentId" | "businessId">>;

/*
 * O ecrã de que a notificação fala, para onde se vai ao tocá-la (na lista da app ou na do
 * sistema): o próprio agendamento, a área de cliente do espaço... As notificações antigas,
 * sem ligação guardada, levam à lista do seu tipo. null = não há ecrã para abrir.
 */
export function notificationHref(link: NotificationLink): { pathname: string; params?: Record<string, string> } | null {
  const type = link.type ?? "";
  if (link.appointmentId) return { pathname: "/appointments", params: { appointmentId: link.appointmentId } };
  if (type.startsWith("LOYALTY_") && link.businessId) return { pathname: "/membro", params: { businessId: link.businessId } };
  if (type.startsWith("APPOINTMENT_") || type.startsWith("PAYMENT_") || type === "REMINDER") return { pathname: "/appointments" };
  if (type.startsWith("LOYALTY_")) return { pathname: "/meus-espacos" };
  return null;
}
