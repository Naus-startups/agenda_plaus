import React, { useState } from "react";
import { ActivityIndicator, Alert, Animated, Image, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";

import { useIOSColors } from "@/components/ios";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { Typography } from "@/constants/theme";
import { useT } from "@/i18n";
import { useAuth } from "../contexts/AuthContext";
import { useFavorites } from "../contexts/FavoritesContext";
import { ApiRequestError } from "../services/api-client";
import {
  appleSignInAvailable,
  googleSignInAvailable,
  signInWithApple,
  signInWithGoogle,
  type SocialMode,
} from "../services/auth";

type Provider = "google" | "apple";

// O que dizer à pessoa para cada recusa do servidor; o resto fica como falha genérica.
const MESSAGES: Record<string, string> = {
  EMAIL_NOT_VERIFIED:
    "O teu endereço de e-mail ainda não foi verificado. Enviámos uma mensagem para a tua caixa de entrada. Verifica o teu e-mail para continuares.",
  GOOGLE_NOT_CONFIGURED: "O início de sessão com a Google ainda não está disponível.",
  APPLE_NOT_CONFIGURED: "O início de sessão com a Apple ainda não está disponível neste telemóvel.",
  GOOGLE_EMAIL_NOT_VERIFIED: "A Google não confirmou o e-mail desta conta.",
  APPLE_EMAIL_NOT_VERIFIED: "A Apple não confirmou o e-mail desta conta.",
  GOOGLE_HANDOFF_INVALID: "A sessão expirou. Tente novamente.",
  // O Expo Go volta à app por um endereço exp://, que só uma API em desenvolvimento aceita.
  GOOGLE_RETURN_URL_NOT_ALLOWED: "Este servidor não aceita o regresso ao Expo Go. Use uma build da app ou a API local.",
};

const GOOGLE_LOGO = require("../../assets/images/google-g.png");

/*
 * "Apple" e "Google" lado a lado, para o ecrã de entrar (mode "login") e o de criar conta
 * (mode "register"). Entrar nunca cria uma conta: quem ainda não a tem é encaminhado para
 * o registo, e quem já a tem e tenta registar-se, para o início de sessão. Com
 * onSwitchMode, esse encaminhamento muda de página no próprio ecrã em vez de navegar.
 *
 * Seguem as regras de marca: Apple preto (branco no modo escuro) com o logótipo da maçã,
 * Google branco com o "G" a cores e contorno.
 */
export function SocialAuthButtons({
  mode,
  disabled,
  onBusyChange,
  onSwitchMode,
}: {
  mode: SocialMode;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onSwitchMode?: (mode: SocialMode) => void;
}) {
  const t = useT();
  const router = useRouter();
  const colors = useIOSColors();
  const isDark = useColorScheme() === "dark";
  const { refresh: refreshAuth } = useAuth();
  const { refresh: refreshFavorites } = useFavorites();

  const [busy, setBusy] = useState<Provider | null>(null);

  if (!googleSignInAvailable && !appleSignInAvailable) return null;

  const run = async (provider: Provider) => {
    if (busy || disabled) return;

    try {
      setBusy(provider);
      onBusyChange?.(true);

      const result = provider === "google" ? await signInWithGoogle(mode) : await signInWithApple(mode);
      if (!result) return;

      await refreshAuth();
      void refreshFavorites();
      // Conta nova: o passo seguinte é indicar a província e o bairro.
      router.replace(mode === "register" ? ("/localizacao" as never) : "/");
    } catch (error) {
      const code = error instanceof ApiRequestError ? error.code : "";

      if (code === "SOCIAL_NOT_REGISTERED") {
        Alert.alert(t("Conta não encontrada"), t("Esta conta ainda não está registada no agenda+. Crie uma conta primeiro."), [
          { text: t("Cancelar"), style: "cancel" },
          { text: t("Criar conta"), onPress: () => (onSwitchMode ? onSwitchMode("register") : router.push("/cadastro")) },
        ]);
        return;
      }

      if (code === "EMAIL_ALREADY_REGISTERED") {
        Alert.alert(t("Conta existente"), t("Já existe uma conta com este e-mail. Inicie sessão."), [
          { text: t("Cancelar"), style: "cancel" },
          { text: t("Entrar"), onPress: () => (onSwitchMode ? onSwitchMode("login") : router.replace("/login")) },
        ]);
        return;
      }

      if (__DEV__) console.warn(`Login com ${provider} falhou:`, error);

      // Só um pedido que nem chegou ao servidor é problema de ligação; o resto diz o que foi.
      const message =
        MESSAGES[code] ??
        (error instanceof ApiRequestError ? error.message : "Não foi possível contactar o servidor. Verifique a ligação à internet e tente novamente.");

      Alert.alert(mode === "register" ? t("Não foi possível criar a conta") : t("Não foi possível entrar"), t(message));
    } finally {
      setBusy(null);
      onBusyChange?.(false);
    }
  };

  const inactive = Boolean(disabled || busy);
  const apple = isDark
    ? { background: "#FFFFFF", foreground: "#000000" }
    : { background: "#000000", foreground: "#FFFFFF" };
  const google = isDark
    ? { background: "#131314", foreground: "#E3E3E3", border: "#8E918F" }
    : { background: "#FFFFFF", foreground: "#1F1F1F", border: "#747775" };

  return (
    <View style={styles.container}>
      <View style={styles.divider}>
        <View style={[styles.line, { backgroundColor: colors.border }]} />
        <Text style={[styles.dividerText, { color: colors.textSecondary }]}>
          {mode === "register" ? t("ou registe-se com") : t("ou continue com")}
        </Text>
        <View style={[styles.line, { backgroundColor: colors.border }]} />
      </View>

      <View style={styles.row}>
        {appleSignInAvailable ? (
          <SocialButton
            label={t("Continuar com Apple")}
            busy={busy === "apple"}
            dimmed={inactive && busy !== "apple"}
            disabled={inactive}
            onPress={() => void run("apple")}
            background={apple.background}
            foreground={apple.foreground}
          >
            <Ionicons name="logo-apple" size={20} color={apple.foreground} style={styles.appleLogo} />
            <Text style={[styles.buttonText, { color: apple.foreground }]}>Apple</Text>
          </SocialButton>
        ) : null}
        {googleSignInAvailable ? (
          <SocialButton
            label={t("Continuar com Google")}
            busy={busy === "google"}
            dimmed={inactive && busy !== "google"}
            disabled={inactive}
            onPress={() => void run("google")}
            background={google.background}
            foreground={google.foreground}
            border={google.border}
          >
            <Image source={GOOGLE_LOGO} style={styles.googleLogo} />
            <Text style={[styles.buttonText, { color: google.foreground }]}>Google</Text>
          </SocialButton>
        ) : null}
      </View>
    </View>
  );
}

// Encolhe no instante do toque e volta com uma mola sem ressalto, como os botões do sistema.
function SocialButton({
  label,
  busy,
  dimmed,
  disabled,
  onPress,
  background,
  foreground,
  border,
  children,
}: {
  label: string;
  busy: boolean;
  dimmed: boolean;
  disabled: boolean;
  onPress: () => void;
  background: string;
  foreground: string;
  border?: string;
  children: React.ReactNode;
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const springTo = (toValue: number) =>
    Animated.spring(scale, { toValue, useNativeDriver: true, speed: 40, bounciness: 0 }).start();

  return (
    <Pressable
      style={styles.flex}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => springTo(0.96)}
      onPressOut={() => springTo(1)}
    >
      <Animated.View
        style={[
          styles.button,
          {
            backgroundColor: background,
            borderColor: border ?? background,
            opacity: dimmed ? 0.4 : 1,
            transform: [{ scale }],
          },
        ]}
      >
        {busy ? <ActivityIndicator color={foreground} /> : children}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 28,
    gap: 16,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  dividerText: {
    ...Typography.footnote,
  },
  button: {
    height: 52,
    borderRadius: 26,
    borderCurve: "continuous",
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonText: {
    ...Typography.headline,
  },
  // A maçã do Ionicons assenta um pouco abaixo da linha do texto.
  appleLogo: {
    marginTop: -3,
  },
  googleLogo: {
    width: 18,
    height: 18,
  },
});
