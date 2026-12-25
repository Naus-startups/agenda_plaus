import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { TextInputInstance } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { FilledButton, GroupedSection, TextButton, useIOSColors } from "@/components/ios";
import { Typography } from "@/constants/theme";
import { useT } from "@/i18n";
import { ApiRequestError } from "../../services/api-client";
import {
  confirmVerificationCode,
  getPendingVerification,
  resendVerification,
  type PendingVerification,
} from "../../services/email-verification";

const OFFLINE = "Verifique a ligação à internet e tente novamente.";
const LOGIN_REDIRECT_MS = 2500;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
// A API diz quantos segundos faltam, não a que horas acaba: o relógio do telemóvel pode estar errado.
const deadlineIn = (seconds: number | null) => (seconds ? Date.now() + seconds * 1000 : null);
const secondsUntil = (deadline: number | null, now: number) =>
  deadline === null ? 0 : Math.max(0, Math.ceil((deadline - now) / 1000));

/*
 * O código de 6 dígitos recebido por e-mail, depois de criar a conta ou de um início de sessão
 * recusado. Quem o valida é a API. Confirmar não inicia sessão: volta-se à página de entrar.
 */
export default function VerifyEmailScreen() {
  const t = useT();
  const router = useRouter();
  const colors = useIOSColors();
  const { envio } = useLocalSearchParams<{ envio?: string }>();

  const [pending, setPending] = useState<PendingVerification | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [resendAt, setResendAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"confirm" | "resend" | null>(null);
  const [verified, setVerified] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(
    envio === "falhou" ? { ok: false, text: "A tua conta foi criada, mas não foi possível enviar o e-mail. Pede um novo envio." } : null,
  );
  const codeRef = useRef<TextInputInstance>(null);

  const goToLogin = useCallback(() => router.dismissTo("/login"), [router]);

  const load = useCallback(
    () =>
      getPendingVerification().then((next) => {
        // Já não há nada por confirmar (por exemplo, confirmado no site): resta entrar.
        if (!next) return goToLogin();
        setPending(next);
        setNow(Date.now());
        setExpiresAt(deadlineIn(next.codeExpiresIn));
        setResendAt(deadlineIn(next.resendAvailableIn));
      }),
    [goToLogin],
  );

  useEffect(() => {
    if (verified) return;
    void load();
    // Ao voltar da app de e-mail, o tempo que falta volta a ser o do servidor.
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void load();
    });
    return () => subscription.remove();
  }, [load, verified]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!verified) return;
    const timer = setTimeout(goToLogin, LOGIN_REDIRECT_MS);
    return () => clearTimeout(timer);
  }, [verified, goToLogin]);

  const secondsLeft = secondsUntil(expiresAt, now);
  const resendIn = secondsUntil(resendAt, now);
  const email = pending?.email ?? null;

  const confirm = async () => {
    if (busy) return;
    if (code.length !== 6) {
      setNotice({ ok: false, text: "Escreve os 6 números do código." });
      return;
    }
    if (!email) {
      setNotice({ ok: false, text: OFFLINE });
      void load();
      return;
    }

    setBusy("confirm");
    setNotice(null);
    try {
      await confirmVerificationCode({ email, code });
      setVerified(true);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setNotice({ ok: false, text: error.message });
        setCode("");
        if (error.code === "VERIFICATION_CODE_EXPIRED" || error.code === "VERIFICATION_ATTEMPTS_EXCEEDED") setExpiresAt(null);
        codeRef.current?.focus();
      } else {
        setNotice({ ok: false, text: OFFLINE });
      }
    } finally {
      setBusy(null);
    }
  };

  const resend = async () => {
    if (busy) return;
    setBusy("resend");
    setNotice(null);
    try {
      await resendVerification();
      setCode("");
      setNotice({ ok: true, text: "E-mail enviado. Verifica a tua caixa de entrada." });
    } catch (error) {
      setNotice({ ok: false, text: error instanceof ApiRequestError ? error.message : OFFLINE });
    } finally {
      setBusy(null);
      void load();
    }
  };

  if (verified) {
    return (
      <SafeAreaView style={[styles.screen, styles.done, { backgroundColor: colors.background }]}>
        <Ionicons name="checkmark-circle" size={64} color={colors.success} />
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.title, { color: colors.text }]}>
          {t("E-mail verificado")}
        </Text>
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          {t("A tua conta está ativa. Entra com o e-mail e a palavra-passe que escolheste.")}
        </Text>
        <TextButton title={t("Entrar na minha conta")} onPress={goToLogin} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Ionicons name="mail-unread" size={48} color={colors.primary} style={styles.icon} />
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {t("Verifica o teu e-mail")}
          </Text>
          <Text style={[styles.text, { color: colors.textSecondary }]}>{t("Enviámos um código de 6 dígitos para")}</Text>
          <Text style={[styles.email, { color: colors.text }]}>{email ?? " "}</Text>

          <GroupedSection>
            <TextInput
              ref={codeRef}
              accessibilityLabel={t("Código de verificação")}
              style={[styles.code, { color: colors.text }]}
              placeholder="••••••"
              placeholderTextColor={colors.textTertiary}
              selectionColor={colors.primary}
              value={code}
              onChangeText={(text) => setCode(text.replace(/\D/g, "").slice(0, 6))}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              autoFocus
              editable={busy !== "confirm"}
              onSubmitEditing={() => void confirm()}
            />
          </GroupedSection>

          <Text style={[styles.time, { color: colors.textSecondary }]}>
            {secondsLeft > 0 ? `${t("O código expira em")} ${clock(secondsLeft)}` : pending ? t("Não há nenhum código válido. Pede um novo.") : " "}
          </Text>

          {notice ? (
            <Text accessibilityLiveRegion="polite" style={[styles.notice, { color: notice.ok ? colors.success : colors.error }]}>
              {t(notice.text)}
            </Text>
          ) : null}

          <FilledButton title={t("Confirmar código")} loading={busy === "confirm"} disabled={busy !== null} onPress={() => void confirm()} />

          <View style={styles.actions}>
            <TextButton
              title={resendIn > 0 ? `${t("Reenviar código")} (${clock(resendIn)})` : t("Reenviar código")}
              disabled={busy !== null || resendIn > 0}
              onPress={() => void resend()}
            />
            <Text style={[styles.hint, { color: colors.textSecondary }]}>{t("Não encontras o e-mail? Vê também a pasta de spam.")}</Text>
            <TextButton title={t("Voltar ao início de sessão")} disabled={busy !== null} onPress={goToLogin} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1 },
  content: { flexGrow: 1, width: "100%", maxWidth: 540, alignSelf: "center", paddingHorizontal: 16, paddingTop: 32, paddingBottom: 32 },
  done: { alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 32 },
  icon: { alignSelf: "center", marginBottom: 12 },
  title: { ...Typography.title1, textAlign: "center" },
  text: { ...Typography.body, textAlign: "center", marginTop: 8 },
  email: { ...Typography.headline, textAlign: "center", marginTop: 2, marginBottom: 24 },
  code: { minHeight: 64, fontSize: 32, fontWeight: "600", letterSpacing: 10, textAlign: "center" },
  time: { ...Typography.footnote, textAlign: "center", marginTop: -20, marginBottom: 20 },
  notice: { ...Typography.subheadline, textAlign: "center", marginBottom: 16 },
  actions: { alignItems: "center", gap: 16, marginTop: 20 },
  hint: { ...Typography.footnote, textAlign: "center" },
});
