import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { FilledButton, GroupedSection, TextButton, useIOSColors } from "@/components/ios";
import { Typography } from "@/constants/theme";
import { useT } from "@/i18n";
import { ApiRequestError } from "@/services/api-client";
import { requestPasswordReset } from "@/services/auth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// "Esqueceu-se da palavra-passe?": pede o link por e-mail. A nova palavra-passe escolhe-se na
// página que o link abre no navegador, e depois volta-se aqui para entrar.
export default function RecoverPasswordScreen() {
  const t = useT();
  const colors = useIOSColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();

  const [email, setEmail] = useState(typeof params.email === "string" ? params.email : "");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");

  const send = async () => {
    if (sending) return;
    const address = email.trim().toLowerCase();
    setSent("");
    if (!EMAIL_PATTERN.test(address)) {
      setError(t("Indique um e-mail válido."));
      return;
    }

    setSending(true);
    setError("");
    try {
      setSent((await requestPasswordReset(address)).message);
    } catch (caught) {
      setError(t(caught instanceof ApiRequestError ? caught.message : "Verifique a ligação à internet e tente novamente."));
    } finally {
      setSending(false);
    }
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/login"));

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {t("Recuperar palavra-passe")}
          </Text>
          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {t(
              "Indica o e-mail da tua conta. Enviamos-te um link, válido durante 60 minutos, para escolheres uma nova palavra-passe. Se não o encontrares, vê também a pasta de spam.",
            )}
          </Text>

          <GroupedSection error={error}>
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder={t("E-mail")}
              placeholderTextColor={colors.textTertiary}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (error) setError("");
              }}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="username"
              returnKeyType="send"
              onSubmitEditing={() => void send()}
              editable={!sending}
            />
          </GroupedSection>

          {sent ? (
            <Text accessibilityLiveRegion="polite" style={[styles.sent, { color: colors.success }]}>
              {t(sent)}
            </Text>
          ) : null}

          <FilledButton title={t("Enviar link")} loading={sending} onPress={() => void send()} />
          <View style={styles.back}>
            <TextButton title={t("Voltar a entrar")} disabled={sending} onPress={goBack} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flexGrow: 1, width: "100%", maxWidth: 540, alignSelf: "center", paddingHorizontal: 16, paddingTop: 32, paddingBottom: 32 },
  title: { ...Typography.largeTitle },
  description: { ...Typography.body, marginTop: 8, marginBottom: 24 },
  input: { ...Typography.body, minHeight: 52, paddingHorizontal: 16 },
  sent: { ...Typography.subheadline, marginBottom: 16 },
  back: { alignItems: "center", marginTop: 20 },
});
