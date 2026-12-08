import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";

import { markNotificationRead, notificationHref } from "@/services/notifications";

const text = (value: unknown) => (typeof value === "string" && value ? value : null);

/*
 * Tocar numa notificação do sistema (push, aviso em tempo real ou lembrete) abre o ecrã de
 * que ela fala — o agendamento, já aberto, ou a área de cliente do espaço — e marca-a como
 * lida. Também com a app fechada: o toque que a abriu é tratado assim que há sessão e
 * navegação montada (`ready`).
 */
export function useNotificationTaps(ready: boolean): void {
  const router = useRouter();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!ready || Platform.OS === "web") return;

    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const { identifier, content } = response.notification.request;
      if (handled.current === identifier) return;
      handled.current = identifier;
      Notifications.clearLastNotificationResponse();

      const data = (content.data ?? {}) as Record<string, unknown>;
      const notificationId = text(data.notificationId);
      if (notificationId) void markNotificationRead(notificationId).catch(() => undefined);

      const href = notificationHref({
        type: text(data.type) ?? "",
        appointmentId: text(data.appointmentId),
        businessId: text(data.businessId),
      });
      if (href) router.push(href as never);
    };

    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [ready, router]);
}
