import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Animated,
  Linking,
  PanResponder,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { NotificationDTO } from "@slotix/types";
import { useIOSColors } from "@/components/ios";
import { CircleButton, CollapsingTopBar, Reveal } from "@/components/ScreenChrome";
import { Typography } from "@/constants/theme";
import { dateLocale, translate, useT } from "@/i18n";
import { tapFeedback } from "@/services/haptics";
import {
  deleteAllNotifications,
  deleteNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notificationHref,
} from "@/services/notifications";
import { setAppBadge } from "@/services/push";
import { onRealtime } from "@/services/realtime";
import { getMe, updateMe } from "@/services/users";

/*
 * Notificações, como a Central de Notificações do iPhone: agrupadas por dia, cada uma com
 * o ícone do que fala, a hora e a mensagem. Tocar abre o ecrã de que ela fala (o próprio
 * agendamento, a área de cliente do espaço); deslizar para a esquerda apaga-a; "Limpar"
 * apaga todas. Ao sair do ecrã ficam todas lidas (o número no ícone da app volta a zero).
 */

type IconName = keyof typeof Ionicons.glyphMap;

// Ícone e cor de cada tipo, como os ícones das Definições: um quadrado de cor com o símbolo a branco.
function lookOf(type: string): { icon: IconName; color: string } {
  if (type === "APPOINTMENT_CONFIRMED") return { icon: "checkmark", color: "#34C759" };
  if (type.startsWith("APPOINTMENT_CANCELLED")) return { icon: "close", color: "#FF3B30" };
  if (type.startsWith("APPOINTMENT_")) return { icon: "calendar", color: "#1451D6" };
  if (type === "REMINDER") return { icon: "alarm", color: "#FF9500" };
  if (type === "PAYMENT_REFUNDED") return { icon: "arrow-undo", color: "#8E8E93" };
  if (type.startsWith("PAYMENT_")) return { icon: "card", color: "#30B0C7" };
  if (type === "LOYALTY_BIRTHDAY_REWARD") return { icon: "gift", color: "#FF2D55" };
  if (type === "LOYALTY_POINTS_EARNED") return { icon: "star", color: "#FF9500" };
  if (type === "LOYALTY_NEW_PROMOTION" || type === "LOYALTY_NEW_BENEFIT") return { icon: "pricetag", color: "#AF52DE" };
  if (type.startsWith("LOYALTY_")) return { icon: "ribbon", color: "#5856D6" };
  return { icon: "notifications", color: "#8E8E93" };
}

// A hora à direita, como na Central de Notificações: "agora", "há 5 min", "14:30", "ontem", "seg."...
function timeLabel(iso: string): string {
  const date = new Date(iso);
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return translate("agora");
  if (minutes < 60) return translate("há {0} min", [minutes]);
  if (dayKey(date) === 0) return date.toLocaleTimeString(dateLocale(), { hour: "2-digit", minute: "2-digit" });
  if (dayKey(date) === 1) return translate("ontem");
  if (dayKey(date) < 7) return date.toLocaleDateString(dateLocale(), { weekday: "short" });
  return date.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" });
}

// Há quantos dias de calendário (0 = hoje).
function dayKey(date: Date): number {
  const start = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  return Math.round((start(new Date()) - start(date)) / 86_400_000);
}

function sectionOf(iso: string): string {
  const days = dayKey(new Date(iso));
  if (days === 0) return translate("Hoje");
  if (days === 1) return translate("Ontem");
  if (days < 7) return translate("Esta semana");
  return translate("Anteriores");
}

export default function NotificationsScreen() {
  const t = useT();
  const router = useRouter();
  const colors = useIOSColors();
  const insets = useSafeAreaInsets();
  const [scrollY] = useState(() => new Animated.Value(0));

  const [notifications, setNotifications] = useState<NotificationDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  // Guardada no servidor: os espaços de que é membro só lhe enviam promoções e campanhas
  // se a aceitar (pontos e recompensas chegam sempre).
  const [promotions, setPromotions] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await listNotifications();
      setNotifications(data);
      void setAppBadge(data.filter((item) => !item.read).length);
    } catch {
      // fica o que já estava no ecrã
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    listNotifications()
      .then((data) => {
        setNotifications(data);
        void setAppBadge(data.filter((item) => !item.read).length);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
    getMe()
      .then((me) => setPromotions(me.notifyPromotions ?? true))
      .catch(() => undefined);
  }, []);

  // Um aviso novo entra no topo no instante em que chega; ao religar, a lista é relida.
  useEffect(() => {
    const offNotification = onRealtime("notification", (incoming) => {
      setNotifications((current) => (current.some((item) => item.id === incoming.id) ? current : [incoming, ...current]));
    });
    const offResync = onRealtime("resync", () => void load());
    return () => {
      offNotification();
      offResync();
    };
  }, [load]);

  // Ao sair do ecrã, o que se viu fica lido (como a Central de Notificações) e o número no
  // ícone da app desaparece.
  const latest = useRef(notifications);
  useEffect(() => {
    latest.current = notifications;
  }, [notifications]);
  useFocusEffect(
    useCallback(
      () => () => {
        if (!latest.current.some((item) => !item.read)) return;
        void markAllNotificationsRead().catch(() => undefined);
        void setAppBadge(0);
      },
      [],
    ),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const open = (item: NotificationDTO) => {
    tapFeedback();
    if (!item.read) {
      setNotifications((current) => current.map((entry) => (entry.id === item.id ? { ...entry, read: true } : entry)));
      void markNotificationRead(item.id).catch(() => undefined);
    }
    const href = notificationHref(item);
    if (href) router.push(href as never);
  };

  const remove = (item: NotificationDTO) => {
    const previous = notifications;
    setNotifications((current) => current.filter((entry) => entry.id !== item.id));
    deleteNotification(item.id).catch(() => setNotifications(previous));
  };

  const clearAll = () => {
    const run = () => {
      const previous = notifications;
      setNotifications([]);
      void setAppBadge(0);
      deleteAllNotifications().catch(() => {
        setNotifications(previous);
        Alert.alert(t("Não foi possível limpar"), t("Verifique a ligação à internet e tente novamente."));
      });
    };

    // Como no iOS: uma folha de ações com a opção destrutiva a vermelho.
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: [t("Apagar todas as notificações"), t("Cancelar")], destructiveButtonIndex: 0, cancelButtonIndex: 1 },
        (index) => index === 0 && run(),
      );
    } else {
      Alert.alert(t("Apagar todas as notificações?"), undefined, [
        { text: t("Cancelar"), style: "cancel" },
        { text: t("Apagar"), style: "destructive", onPress: run },
      ]);
    }
  };

  const changePromotions = (value: boolean) => {
    setPromotions(value);
    updateMe({ notifyPromotions: value }).catch(() => setPromotions(!value));
  };

  const sections = useMemo(() => {
    const groups: { title: string; items: NotificationDTO[] }[] = [];
    for (const item of notifications) {
      const title = sectionOf(item.createdAt);
      const group = groups.find((entry) => entry.title === title);
      if (group) group.items.push(item);
      else groups.push({ title, items: [item] });
    }
    return groups;
  }, [notifications]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Animated.ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.textSecondary} />}
      >
        <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">
          {t("Notificações")}
        </Text>

        {loading ? (
          <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
        ) : notifications.length === 0 ? (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.card }]}>
              <Ionicons name="notifications-off" size={30} color={colors.textTertiary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>{t("Sem notificações")}</Text>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {t("Os avisos dos seus agendamentos e dos espaços aparecem aqui.")}
            </Text>
          </View>
        ) : (
          sections.map((section, index) => (
            <Reveal key={section.title} index={index}>
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>{section.title}</Text>
                <View style={[styles.group, { backgroundColor: colors.card }]}>
                  {section.items.map((item, position) => (
                    <SwipeToDelete key={item.id} onDelete={() => remove(item)} label={t("Apagar")}>
                      <NotificationRow item={item} last={position === section.items.length - 1} onPress={() => open(item)} />
                    </SwipeToDelete>
                  ))}
                </View>
              </View>
            </Reveal>
          ))
        )}

        {notifications.length > 0 ? (
          <Text style={[styles.hint, { color: colors.textSecondary }]}>{t("Deslize uma notificação para a esquerda para a apagar.")}</Text>
        ) : null}

        {/* Preferências: só o que tem efeito real */}
        <View style={styles.section}>
          <Text style={[styles.groupHeader, { color: colors.textSecondary }]}>{t("PREFERÊNCIAS")}</Text>
          <View style={[styles.group, { backgroundColor: colors.card }]}>
            <View style={styles.settingRow}>
              <View style={[styles.settingIcon, { backgroundColor: "#AF52DE" }]}>
                <Ionicons name="pricetag" size={16} color="#FFFFFF" />
              </View>
              <Text style={[styles.settingTitle, { color: colors.text }]}>{t("Promoções e campanhas")}</Text>
              <Switch value={promotions} onValueChange={changePromotions} trackColor={{ true: "#34C759" }} />
            </View>
            <View style={[styles.separator, { backgroundColor: colors.divider }]} />
            <Pressable onPress={() => void Linking.openSettings()} accessibilityRole="button">
              {({ pressed }) => (
                <View style={[styles.settingRow, pressed && { backgroundColor: colors.backgroundSelected }]}>
                  <View style={[styles.settingIcon, { backgroundColor: "#FF3B30" }]}>
                    <Ionicons name="notifications" size={16} color="#FFFFFF" />
                  </View>
                  <Text style={[styles.settingTitle, { color: colors.text }]}>{t("Som, alertas e ecrã bloqueado")}</Text>
                  <Ionicons name="chevron-forward" size={17} color={colors.textTertiary} />
                </View>
              )}
            </Pressable>
          </View>
          <Text style={[styles.groupFooter, { color: colors.textSecondary }]}>
            {t("Os avisos de agendamentos, pontos e recompensas chegam sempre. O som e os alertas mudam-se nas definições do telemóvel.")}
          </Text>
        </View>
      </Animated.ScrollView>

      <CollapsingTopBar
        scrollY={scrollY}
        title={t("Notificações")}
        left={<CircleButton icon="chevron-back" label={t("Voltar")} onPress={() => (router.canGoBack() ? router.back() : router.replace("/" as never))} />}
        right={
          notifications.length > 0 ? (
            <Pressable onPress={clearAll} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Apagar todas as notificações")}>
              {({ pressed }) => (
                <View style={[styles.clearButton, { backgroundColor: colors.card, opacity: pressed ? 0.6 : 1 }]}>
                  <Text style={[styles.clearText, { color: colors.primary }]}>{t("Limpar")}</Text>
                </View>
              )}
            </Pressable>
          ) : null
        }
      />
    </View>
  );
}

/* Uma notificação: ícone, título e hora na mesma linha, a mensagem por baixo. */
function NotificationRow({ item, last, onPress }: { item: NotificationDTO; last: boolean; onPress: () => void }) {
  const t = useT();
  const colors = useIOSColors();
  const look = lookOf(item.type);

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityHint={item.read ? undefined : t("Por ler")}>
      {({ pressed }) => (
        <View style={[styles.row, { backgroundColor: pressed ? colors.backgroundSelected : colors.card }]}>
          {/* Ponto azul de "por ler", como no Mail */}
          <View style={[styles.unreadDot, { backgroundColor: item.read ? "transparent" : colors.primary }]} />
          <View style={[styles.icon, { backgroundColor: look.color }]}>
            <Ionicons name={look.icon} size={19} color="#FFFFFF" />
          </View>
          <View style={[styles.rowBody, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider }]}>
            <View style={styles.rowTop}>
              <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
                {t(item.title)}
              </Text>
              <Text style={[styles.rowTime, { color: colors.textSecondary }]}>{timeLabel(item.createdAt)}</Text>
            </View>
            <Text style={[styles.rowMessage, { color: colors.textSecondary }]} numberOfLines={3}>
              {t(item.message)}
            </Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const ACTION_WIDTH = 88;

/*
 * Deslizar para a esquerda mostra "Apagar" a vermelho, como no Mail; um deslize longo
 * apaga logo. Só responde a gestos horizontais, para não roubar o scroll da lista.
 */
function SwipeToDelete({ children, onDelete, label }: { children: React.ReactNode; onDelete: () => void; label: string }) {
  const [x] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);
  // Onde a linha ficou no fim do último gesto (0 fechada, -ACTION_WIDTH com "Apagar" à vista).
  const offset = useRef(0);

  const settle = (to: number) => {
    offset.current = to;
    Animated.spring(x, { toValue: to, useNativeDriver: true, speed: 20, bounciness: 0 }).start();
  };

  const removeNow = () => {
    tapFeedback();
    Animated.timing(x, { toValue: -Math.max(width, 400), duration: 200, useNativeDriver: true }).start(onDelete);
  };

  // A ref só é lida dentro dos gestos (depois do render), nunca a desenhar.
  /* eslint-disable react-hooks/refs */
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
        onPanResponderMove: (_, gesture) => x.setValue(Math.min(0, offset.current + gesture.dx)),
        onPanResponderRelease: (_, gesture) => {
          const position = offset.current + gesture.dx;
          if (width > 0 && position < -width * 0.6) removeNow();
          else settle(position < -ACTION_WIDTH / 2 || gesture.vx < -0.5 ? -ACTION_WIDTH : 0);
        },
        onPanResponderTerminate: () => settle(0),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [x, width],
  );
  /* eslint-enable react-hooks/refs */

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.swipe}>
      {/* Só aparece quando a linha começa a deslizar (senão espreitava nos cantos). */}
      <Animated.View style={[styles.deleteAction, { opacity: x.interpolate({ inputRange: [-24, 0], outputRange: [1, 0], extrapolate: "clamp" }) }]}>
        <Pressable style={styles.deletePress} onPress={removeNow} accessibilityRole="button" accessibilityLabel={label}>
          <Ionicons name="trash" size={20} color="#FFFFFF" />
          <Text style={styles.deleteText}>{label}</Text>
        </Pressable>
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...responder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
  },
  largeTitle: {
    ...Typography.largeTitle,
    marginBottom: 12,
  },
  loading: {
    marginTop: 60,
  },
  section: {
    marginTop: 18,
  },
  sectionTitle: {
    ...Typography.title3,
    fontWeight: "700",
    marginBottom: 8,
    marginLeft: 4,
  },
  group: {
    borderRadius: 14,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  swipe: {
    overflow: "hidden",
  },
  deleteAction: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    width: ACTION_WIDTH,
    backgroundColor: "#FF3B30",
  },
  deletePress: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  deleteText: {
    ...Typography.footnote,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingLeft: 6,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 26,
    marginRight: 6,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 9,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    marginRight: 12,
  },
  rowBody: {
    flex: 1,
    paddingTop: 11,
    paddingBottom: 12,
    paddingRight: 16,
    gap: 2,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  rowTitle: {
    ...Typography.subheadline,
    fontWeight: "600",
    flex: 1,
  },
  rowTime: {
    ...Typography.footnote,
  },
  rowMessage: {
    ...Typography.subheadline,
  },
  hint: {
    ...Typography.footnote,
    textAlign: "center",
    marginTop: 12,
  },
  groupHeader: {
    ...Typography.footnote,
    marginLeft: 16,
    marginBottom: 7,
  },
  groupFooter: {
    ...Typography.footnote,
    marginHorizontal: 16,
    marginTop: 7,
  },
  settingRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 12,
  },
  settingIcon: {
    width: 29,
    height: 29,
    borderRadius: 7,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  settingTitle: {
    ...Typography.body,
    flex: 1,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 57,
  },
  clearButton: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  clearText: {
    ...Typography.subheadline,
    fontWeight: "600",
  },
  empty: {
    alignItems: "center",
    paddingTop: 70,
    paddingHorizontal: 30,
    gap: 8,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  emptyTitle: {
    ...Typography.title3,
    fontWeight: "700",
  },
  emptyText: {
    ...Typography.subheadline,
    textAlign: "center",
  },
});
