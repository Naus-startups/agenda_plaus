import type { NotificationDTO } from "@slotix/types";
import { AuthorizationError, NotFoundError, ValidationError } from "../../shared/errors";
import { notificationsRepository } from "./notifications.repository";
import { sendPush } from "./pushNotifications";
import { realtimeHub } from "../realtime/realtime.hub";

// What a notification is about: the app opens that screen when it is tapped.
export interface NotificationLink {
  appointmentId?: string | null;
  businessId?: string | null;
}

function toNotificationDTO(notification: {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: Date;
  appointmentId: string | null;
  businessId: string | null;
}): NotificationDTO {
  return {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    read: notification.read,
    createdAt: notification.createdAt.toISOString(),
    appointmentId: notification.appointmentId,
    businessId: notification.businessId,
  };
}

export const notificationsService = {
  // Stored for the bell, delivered at once to the user's open dashboard/app (realtime),
  // and also pushed, with sound, to the user's phones.
  async notify(userId: string, type: string, title: string, message: string, link: NotificationLink = {}): Promise<void> {
    const notification = await notificationsRepository.create({
      userId,
      type,
      title,
      message,
      appointmentId: link.appointmentId ?? null,
      businessId: link.businessId ?? null,
    });
    const dto = toNotificationDTO(notification);
    realtimeHub.send([userId], { type: "notification", data: dto });
    await sendPush(userId, title, message, {
      notificationId: dto.id,
      type,
      appointmentId: dto.appointmentId ?? null,
      businessId: dto.businessId ?? null,
    });
  },

  // What the dashboard records about its own actions ("Cliente criado", ...), so it stays
  // in the bell instead of only lasting until the page reloads. Not pushed: the person is
  // the one who just did it.
  async createForSelf(userId: string, input: { type?: unknown; title?: unknown; message?: unknown }): Promise<NotificationDTO> {
    const title = typeof input.title === "string" ? input.title.trim().slice(0, 200) : "";
    const message = typeof input.message === "string" ? input.message.trim().slice(0, 1000) : "";
    if (!title || !message) throw new ValidationError("O título e a mensagem são obrigatórios.", "NOTIFICATION_INVALID");

    const type = typeof input.type === "string" && /^[A-Z_]{1,40}$/.test(input.type) ? input.type : "INFO";
    const notification = await notificationsRepository.create({ userId, type, title, message });
    return toNotificationDTO(notification);
  },

  async registerPushToken(userId: string, token: unknown): Promise<void> {
    if (typeof token !== "string" || !/^(Exponent|Expo)PushToken\[[A-Za-z0-9_-]{1,200}\]$/.test(token)) {
      throw new ValidationError("Token de notificações inválido.", "PUSH_TOKEN_INVALID");
    }
    await notificationsRepository.savePushToken(userId, token);
  },

  async removePushToken(userId: string, token: unknown): Promise<void> {
    if (typeof token === "string") await notificationsRepository.deletePushToken(userId, token);
  },

  async listMine(userId: string): Promise<NotificationDTO[]> {
    const notifications = await notificationsRepository.findByUser(userId);
    return notifications.map(toNotificationDTO);
  },

  async markRead(id: string, userId: string): Promise<NotificationDTO> {
    const notification = await notificationsRepository.findById(id);
    if (!notification) throw new NotFoundError("Notificação não encontrada.", "NOTIFICATION_NOT_FOUND");
    if (notification.userId !== userId) throw new AuthorizationError();

    const updated = await notificationsRepository.markRead(id);
    return toNotificationDTO(updated);
  },

  async markAllRead(userId: string): Promise<void> {
    await notificationsRepository.markAllRead(userId);
  },

  // Swiping one away in the app ("Apagar").
  async remove(id: string, userId: string): Promise<void> {
    const notification = await notificationsRepository.findById(id);
    if (!notification) throw new NotFoundError("Notificação não encontrada.", "NOTIFICATION_NOT_FOUND");
    if (notification.userId !== userId) throw new AuthorizationError();
    await notificationsRepository.delete(id);
  },

  // "Limpar tudo": the list is emptied, not just marked as read.
  async removeAll(userId: string): Promise<void> {
    await notificationsRepository.deleteAll(userId);
  },
};
