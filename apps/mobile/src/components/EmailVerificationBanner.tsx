import React, { useCallback, useEffect, useState } from "react";
import { AppState, KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";

import { FilledButton, GroupedSection, TextButton, useIOSColors } from "@/components/ios";
import { Typography } from "@/constants/theme";
import { useT } from "@/i18n";
import { ApiRequestError } from "../services/api-client";
import {
  changeUnverifiedEmail,
  getPendingVerification,
  onVerificationChanged,
  resendVerification,
  type PendingVerification,
} from "../services/email-verification";

const OFFLINE = "Verifique a ligação à internet e tente novamente.";

/*
 * Aviso "E-mail não verificado", no ecrã de entrada: é o único que uma conta por confirmar
 * consegue abrir, porque a API não lhe dá sessão. Não se pode fechar. O estado é perguntado
 * ao servidor ao abrir a app e ao voltar a ela.
 */
export function EmailVerificationBanner() {
  const t = useT();
  const router = useRouter();
  const colors = useIOSColors();

  const [pending, setPending] = useState<PendingVerification | null>(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [changing, setChanging] = useState(false);

  const load = useCallback(() => getPendingVerification().then(setPending), []);

  useEffect(() => {
    void load();
    const stop = onVerificationChanged(() => {
      setNotice(null);
      void load();
    });
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void load();
    });
    return () => {
      stop();
      subscription.remove();
    };
  }, [load]);

  if (!pending) return null;

  const resend = async () => {
    if (sending) return;
    setSending(true);
    setNotice(null);
    try {
      const { emailVerified } = await resendVerification();
      setNotice({
        ok: true,
        text: emailVerified ? "O teu e-mail já está verificado. Podes entrar na tua conta." : "E-mail enviado. Verifica a tua caixa de entrada.",
      });
    } catch (error) {
      setNotice({ ok: false, text: error instanceof ApiRequestError ? error.message : OFFLINE });
    } finally {
      setSending(false);
      void load();
    }
  };

  return (
    <View accessibilityRole="alert" style={[styles.banner, { backgroundColor: colors.warningBackground, borderColor: colors.warning }]}>
      <View style={styles.row}>
        <Ionicons name="mail-unread" size={20} color={colors.warning} />
        <View style={styles.flex}>
          <Text style={[styles.title, { color: colors.text }]}>{t("E-mail não verificado")}</Text>
          <Text style={[styles.message, { color: colors.text }]}>
            {t("O teu endereço de e-mail ainda não foi confirmado. Verifica a tua caixa de entrada para desbloquear o acesso à tua conta.")}
          </Text>
          {pending.email ? (
            <Text style={[styles.email, { color: colors.text }]} numberOfLines={1}>
              {pending.email}
            </Text>
          ) : null}
          {notice ? (
            <Text accessibilityLiveRegion="polite" style={[styles.message, { color: notice.ok ? colors.success : colors.error }]}>
              {t(notice.text)}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.actions}>
        <TextButton title={t("Introduzir código")} disabled={sending} onPress={() => router.push("/verificar-email" as never)} />
        <TextButton title={t("Reenviar código")} disabled={sending} onPress={() => void resend()} />
        {pending.canChangeEmail ? <TextButton title={t("Alterar e-mail")} disabled={sending} onPress={() => setChanging(true)} /> : null}
      </View>

      <ChangeEmailSheet
        visible={changing}
        onClose={() => setChanging(false)}
        onChanged={(emailSent) => {
          setChanging(false);
          setNotice(
            emailSent
              ? { ok: true, text: "E-mail alterado. Enviámos um novo código de verificação." }
              : { ok: false, text: "E-mail alterado, mas não foi possível enviar o código. Pede um novo envio." },
          );
          void load();
        }}
      />
    </View>
  );
}

function ChangeEmailSheet({ visible, onClose, onChanged }: { visible: boolean; onClose: () => void; onChanged: (emailSent: boolean) => void }) {
  const t = useT();
  const colors = useIOSColors();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!email.trim() || !password) {
      setError(t("Indica o novo e-mail e a tua palavra-passe."));
      return;
    }
    setSaving(true);
    setError("");
    try {
      const { emailSent } = await changeUnverifiedEmail({ email: email.trim().toLowerCase(), password });
      setEmail("");
      setPassword("");
      onChanged(emailSent);
    } catch (caught) {
      setError(t(caught instanceof ApiRequestError ? caught.message : OFFLINE));
    } finally {
      setSaving(false);
    }
  };

  const input = [styles.input, { color: colors.text }];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <Text accessibilityRole="header" style={[styles.sheetTitle, { color: colors.text }]}>
            {t("Alterar e-mail")}
          </Text>
          <GroupedSection error={error}>
            <TextInput
              style={input}
              placeholder={t("Novo e-mail")}
              placeholderTextColor={colors.textTertiary}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              editable={!saving}
            />
            <TextInput
              style={input}
              placeholder={t("Palavra-passe da conta")}
              placeholderTextColor={colors.textTertiary}
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
              autoComplete="current-password"
              secureTextEntry
              editable={!saving}
              onSubmitEditing={() => void save()}
            />
          </GroupedSection>
          <FilledButton title={t("Guardar")} loading={saving} onPress={() => void save()} />
          <View style={styles.cancel}>
            <TextButton title={t("Cancelar")} disabled={saving} onPress={onClose} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  banner: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 12,
    gap: 8,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
  },
  row: { flexDirection: "row", gap: 10 },
  title: { ...Typography.subheadline, fontWeight: "600" },
  message: { ...Typography.footnote, marginTop: 2 },
  email: { ...Typography.footnote, fontWeight: "600", marginTop: 2 },
  actions: { flexDirection: "row", flexWrap: "wrap", columnGap: 20, rowGap: 6, paddingLeft: 30 },
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0, 0, 0, 0.4)" },
  sheet: { padding: 20, paddingBottom: 36, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderCurve: "continuous" },
  sheetTitle: { ...Typography.headline, textAlign: "center", marginBottom: 16 },
  input: { ...Typography.body, minHeight: 52, paddingHorizontal: 16 },
  cancel: { alignItems: "center", marginTop: 16 },
});
