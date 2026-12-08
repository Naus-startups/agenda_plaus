import React, { forwardRef, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type LayoutChangeEvent,
  type ScrollViewInstance,
  type TextInputInstance,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { FilledButton, GroupedSection, TextButton, useIOSColors } from "@/components/ios";
import { AuroraBackdrop } from "@/components/ios/AuroraBackdrop";
import { BrandIcon } from "@/components/Brand";
import { SocialAuthButtons } from "@/components/SocialAuthButtons";
import { Typography } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { translate, useT } from "@/i18n";
import { useAuth } from "../contexts/AuthContext";
import { useFavorites } from "../contexts/FavoritesContext";
import { ApiRequestError } from "../services/api-client";
import { login, register, type SocialMode } from "../services/auth";
import { tapFeedback } from "../services/haptics";

/*
 * Entrar e Criar conta no mesmo ecrã, como duas páginas lado a lado. Passa-se de uma
 * para a outra a deslizar com o dedo ou tocando no seletor do topo; o seletor, o título
 * e as próprias páginas acompanham o dedo a cada instante (não só quando a página
 * assenta), por isso dá para começar a deslizar, mudar de ideias e voltar.
 */

const PAGES: SocialMode[] = ["login", "register"];
const MAX_WIDTH = 540;
// A API exige pelo menos 8 caracteres — validar o mesmo aqui evita um erro só depois de enviar.
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthScreen({ initialMode }: { initialMode: SocialMode }) {
  const colors = useIOSColors();
  const isDark = useColorScheme() === "dark";

  const initialPage = PAGES.indexOf(initialMode);
  const [width, setWidth] = useState(0);
  // Cada página tem a altura da área visível e desliza por dentro. Sem isto a página
  // crescia até ao tamanho do formulário e o fim do "Criar conta" (os botões Apple e
  // Google) ficava cortado, sem dar para descer até lá.
  const [pagerHeight, setPagerHeight] = useState(0);
  const [page, setPage] = useState(initialPage);
  const pageRef = useRef(initialPage);
  const pagerRef = useRef<ScrollViewInstance>(null);
  const [scrollX] = useState(() => new Animated.Value(0));
  const [entrance] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));

  // Ao abrir, o topo, o seletor e o formulário sobem e aparecem um a seguir ao outro,
  // com uma mola sem ressalto.
  useEffect(() => {
    Animated.stagger(
      70,
      entrance.map((value) => Animated.spring(value, { toValue: 1, useNativeDriver: true, speed: 12, bounciness: 0 })),
    ).start();
  }, [entrance]);

  const rise = (index: number) => ({
    opacity: entrance[index],
    transform: [{ translateY: entrance[index].interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
  });

  // 0 na página de entrar, 1 na de criar conta — e tudo o que está entre os dois enquanto se desliza.
  const progress = scrollX.interpolate({
    inputRange: [0, Math.max(width, 1)],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.min(event.nativeEvent.layout.width, MAX_WIDTH);
    if (Math.abs(next - width) > 0.5) setWidth(next);
  };

  // Ao medir (ou ao rodar o ecrã), mantém a página em que se estava.
  useEffect(() => {
    if (width > 0) pagerRef.current?.scrollTo({ x: pageRef.current * width, animated: false });
  }, [width]);

  const goTo = (mode: SocialMode) => {
    const target = PAGES.indexOf(mode);
    pagerRef.current?.scrollTo({ x: target * width, animated: true });
  };

  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true });

  // A página muda a meio do gesto (quando passa de metade), com um toque háptico leve.
  useEffect(() => {
    if (width <= 0) return;
    const id = scrollX.addListener(({ value }) => {
      const next = Math.round(value / width);
      if (next !== pageRef.current && next >= 0 && next < PAGES.length) {
        pageRef.current = next;
        setPage(next);
        tapFeedback();
      }
    });
    return () => scrollX.removeListener(id);
  }, [scrollX, width]);

  const pageStyle = (index: number) => ({
    opacity: progress.interpolate({
      inputRange: [index - 1, index, index + 1],
      outputRange: [0.25, 1, 0.25],
      extrapolate: "clamp",
    }),
    transform: [
      {
        scale: progress.interpolate({
          inputRange: [index - 1, index, index + 1],
          outputRange: [0.94, 1, 0.94],
          extrapolate: "clamp",
        }),
      },
    ],
  });

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      <AuroraBackdrop />

      <SafeAreaView style={styles.flex} edges={["top", "bottom"]}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.column} onLayout={onLayout}>
            <Animated.View style={rise(0)}>
              <Header progress={progress} />
            </Animated.View>

            <Animated.View style={rise(1)}>
              <ModeSwitch progress={progress} page={page} onSelect={goTo} />
            </Animated.View>

            {width > 0 ? (
              <Animated.View
                style={[styles.flex, rise(2)]}
                onLayout={(event) => setPagerHeight(event.nativeEvent.layout.height)}
              >
                <Animated.ScrollView
                  ref={pagerRef}
                  horizontal
                  pagingEnabled
                  bounces={false}
                  overScrollMode="never"
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentOffset={{ x: initialPage * width, y: 0 }}
                  scrollEventThrottle={16}
                  onScroll={onScroll}
                  style={styles.flex}
                >
                  <Animated.View style={[{ width, height: pagerHeight || undefined }, pageStyle(0)]}>
                    <LoginForm active={page === 0} onSwitchMode={goTo} />
                  </Animated.View>
                  <Animated.View style={[{ width, height: pagerHeight || undefined }, pageStyle(1)]}>
                    <RegisterForm active={page === 1} onSwitchMode={goTo} />
                  </Animated.View>
                </Animated.ScrollView>
              </Animated.View>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

type Progress = Animated.AnimatedInterpolation<number>;

/* ---------------------------------------------------------
   Topo: ícone e título, que trocam a acompanhar o dedo
--------------------------------------------------------- */

function Header({ progress }: { progress: Progress }) {
  const t = useT();
  const colors = useIOSColors();

  const titles = [
    { title: t("Bem-vindo de volta"), subtitle: t("Entre para ver e gerir as suas marcações.") },
    { title: t("Crie a sua conta"), subtitle: t("Marque serviços de beleza em segundos.") },
  ];

  return (
    <View style={styles.header}>
      <BrandIcon size={56} />
      <View style={styles.titles}>
        {titles.map((item, index) => {
          const range = [index - 1, index, index + 1];
          return (
            <Animated.View
              key={index}
              style={[
                styles.titleLayer,
                {
                  opacity: progress.interpolate({ inputRange: range, outputRange: [0, 1, 0], extrapolate: "clamp" }),
                  transform: [
                    {
                      translateX: progress.interpolate({
                        inputRange: range,
                        outputRange: [40, 0, -40],
                        extrapolate: "clamp",
                      }),
                    },
                  ],
                },
              ]}
            >
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
                {item.title}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={2}>
                {item.subtitle}
              </Text>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

/* ---------------------------------------------------------
   Seletor segmentado: o marcador segue o dedo
--------------------------------------------------------- */

function ModeSwitch({
  progress,
  page,
  onSelect,
}: {
  progress: Progress;
  page: number;
  onSelect: (mode: SocialMode) => void;
}) {
  const t = useT();
  const colors = useIOSColors();
  const isDark = useColorScheme() === "dark";
  const [segment, setSegment] = useState(0);
  const labels = [t("Entrar"), t("Criar conta")];

  return (
    <View
      style={[styles.switch, { backgroundColor: colors.input }]}
      onLayout={(event) => setSegment((event.nativeEvent.layout.width - 4) / 2)}
      accessibilityRole="tablist"
    >
      {segment > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.switchThumb,
            {
              width: segment,
              backgroundColor: isDark ? "#636366" : "#FFFFFF",
              transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, segment] }) }],
            },
          ]}
        />
      ) : null}
      {labels.map((label, index) => (
        <Pressable
          key={label}
          style={styles.switchSegment}
          accessibilityRole="tab"
          accessibilityState={{ selected: page === index }}
          onPress={() => onSelect(PAGES[index])}
        >
          <Animated.Text
            style={[
              styles.switchLabel,
              {
                color: colors.text,
                opacity: progress.interpolate({
                  inputRange: [index - 1, index, index + 1],
                  outputRange: [0.55, 1, 0.55],
                  extrapolate: "clamp",
                }),
              },
            ]}
          >
            {label}
          </Animated.Text>
        </Pressable>
      ))}
    </View>
  );
}

/* ---------------------------------------------------------
   Página "Entrar"
--------------------------------------------------------- */

function usePasswordToggle() {
  const t = useT();
  const colors = useIOSColors();
  const [visible, setVisible] = useState(false);

  const toggle = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={visible ? t("Ocultar palavra-passe") : t("Mostrar palavra-passe")}
      onPress={() => setVisible((value) => !value)}
      hitSlop={10}
    >
      <Ionicons name={visible ? "eye-off" : "eye"} size={20} color={colors.textTertiary} />
    </Pressable>
  );

  return { visible, toggle };
}

function LoginForm({ active, onSwitchMode }: { active: boolean; onSwitchMode: (mode: SocialMode) => void }) {
  const t = useT();
  const router = useRouter();
  const { refresh: refreshAuth } = useAuth();
  const { refresh: refreshFavorites } = useFavorites();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [socialBusy, setSocialBusy] = useState(false);
  const { visible: showPassword, toggle } = usePasswordToggle();

  const passwordRef = useRef<TextInputInstance>(null);

  const handleLogin = async () => {
    if (loading || socialBusy) return;

    if (!email.trim() || !EMAIL_PATTERN.test(email.trim())) {
      setError(t("Indique um e-mail válido."));
      return;
    }
    if (!password) {
      setError(t("Indique a sua palavra-passe."));
      return;
    }

    try {
      setLoading(true);
      setError("");

      await login({ email: email.trim().toLowerCase(), password });
      await refreshAuth();
      void refreshFavorites();

      // replace impede voltar ao login com o gesto de recuar.
      router.replace("/");
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.statusCode === 401) {
        setError(t("E-mail ou palavra-passe incorretos."));
        return;
      }

      Alert.alert(
        t("Não foi possível entrar"),
        caught instanceof ApiRequestError ? t(caught.message) : t("Verifique a ligação à internet e tente novamente."),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    Alert.alert(t("Recuperar palavra-passe"), t("A recuperação da conta ainda não está disponível."));
  };

  return (
    <PageScroll>
      <View importantForAccessibility={active ? "auto" : "no-hide-descendants"} accessibilityElementsHidden={!active}>
        <GroupedSection error={error}>
          <AuthField
            placeholder={t("E-mail")}
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (error) setError("");
            }}
            invalid={Boolean(error)}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            submitBehavior="submit"
          />
          <AuthField
            ref={passwordRef}
            placeholder={t("Palavra-passe")}
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (error) setError("");
            }}
            invalid={Boolean(error)}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={handleLogin}
            trailing={toggle}
          />
        </GroupedSection>

        <FilledButton
          title={t("Entrar")}
          onPress={handleLogin}
          loading={loading}
          disabled={!email.trim() || !password}
        />

        <View style={styles.centered}>
          <TextButton title={t("Esqueceu-se da palavra-passe?")} disabled={loading} onPress={handleForgotPassword} />
        </View>

        <SocialAuthButtons mode="login" disabled={loading} onBusyChange={setSocialBusy} onSwitchMode={onSwitchMode} />
      </View>
    </PageScroll>
  );
}

/* ---------------------------------------------------------
   Página "Criar conta"
--------------------------------------------------------- */

type Field = "name" | "email" | "phone" | "password" | "confirmPassword";
type Errors = Partial<Record<Field, string>>;

function validate(values: Record<Field, string>): Errors {
  const errors: Errors = {};
  const name = values.name.trim();

  if (!name) errors.name = translate("Indique o seu nome.");
  else if (name.length < 3) errors.name = translate("O nome deve ter pelo menos 3 caracteres.");

  if (!values.email.trim()) errors.email = translate("Indique o seu e-mail.");
  else if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = translate("O e-mail não é válido.");

  if (!values.phone.trim()) errors.phone = translate("Indique o seu telefone.");
  else if (values.phone.replace(/\D/g, "").length < 9) errors.phone = translate("O número de telefone não é válido.");

  if (!values.password) errors.password = translate("Escolha uma palavra-passe.");
  else if (values.password.length < MIN_PASSWORD_LENGTH)
    errors.password = translate("A palavra-passe deve ter pelo menos {0} caracteres.", [MIN_PASSWORD_LENGTH]);

  if (!values.confirmPassword) errors.confirmPassword = translate("Confirme a palavra-passe.");
  else if (values.password !== values.confirmPassword)
    errors.confirmPassword = translate("As palavras-passe não coincidem.");

  return errors;
}

function RegisterForm({ active, onSwitchMode }: { active: boolean; onSwitchMode: (mode: SocialMode) => void }) {
  const t = useT();
  const router = useRouter();
  const colors = useIOSColors();
  const { refresh: refreshAuth } = useAuth();
  const { refresh: refreshFavorites } = useFavorites();

  const [values, setValues] = useState<Record<Field, string>>({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const [socialBusy, setSocialBusy] = useState(false);
  const { visible: showPassword, toggle } = usePasswordToggle();

  const emailRef = useRef<TextInputInstance>(null);
  const phoneRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  // Corrigir um campo apaga logo o erro desse campo (validação em linha, não só ao enviar).
  const setField = (field: Field) => (text: string) => {
    setValues((current) => ({ ...current, [field]: text }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleCreateAccount = async () => {
    if (loading || socialBusy) return;

    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      setLoading(true);

      await register({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        phone: values.phone.trim(),
        password: values.password,
      });

      // O registo já devolve a sessão, por isso a pessoa entra diretamente na app.
      await refreshAuth();
      void refreshFavorites();
      // Conta nova: o passo seguinte é indicar a província e o bairro.
      router.replace("/localizacao" as never);
    } catch (error) {
      if (error instanceof ApiRequestError && error.code === "EMAIL_ALREADY_REGISTERED") {
        setErrors({ email: t("Já existe uma conta com este e-mail.") });
        Alert.alert(t("Conta existente"), t("Já existe uma conta com este e-mail. Entre com a sua palavra-passe."), [
          { text: t("Cancelar"), style: "cancel" },
          { text: t("Entrar"), onPress: () => onSwitchMode("login") },
        ]);
        return;
      }

      Alert.alert(
        t("Não foi possível criar a conta"),
        error instanceof ApiRequestError ? t(error.message) : t("Verifique a ligação à internet e tente novamente."),
      );
    } finally {
      setLoading(false);
    }
  };

  const accountError = errors.name ?? errors.email ?? errors.phone;
  const passwordError = errors.password ?? errors.confirmPassword;

  return (
    <PageScroll>
      <View importantForAccessibility={active ? "auto" : "no-hide-descendants"} accessibilityElementsHidden={!active}>
        <GroupedSection header={t("Os seus dados")} error={accountError}>
          <AuthField
            placeholder={t("Nome completo")}
            value={values.name}
            onChangeText={setField("name")}
            invalid={Boolean(errors.name)}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            submitBehavior="submit"
          />
          <AuthField
            ref={emailRef}
            placeholder={t("E-mail")}
            value={values.email}
            onChangeText={setField("email")}
            invalid={Boolean(errors.email)}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => phoneRef.current?.focus()}
            submitBehavior="submit"
          />
          <AuthField
            ref={phoneRef}
            placeholder={t("Telefone")}
            value={values.phone}
            onChangeText={setField("phone")}
            invalid={Boolean(errors.phone)}
            autoComplete="tel"
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            submitBehavior="submit"
          />
        </GroupedSection>

        <GroupedSection header={t("Segurança")} error={passwordError}>
          <AuthField
            ref={passwordRef}
            placeholder={t("Palavra-passe")}
            value={values.password}
            onChangeText={setField("password")}
            invalid={Boolean(errors.password)}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            onSubmitEditing={() => confirmRef.current?.focus()}
            submitBehavior="submit"
            trailing={toggle}
          />
          <AuthField
            ref={confirmRef}
            placeholder={t("Confirmar palavra-passe")}
            value={values.confirmPassword}
            onChangeText={setField("confirmPassword")}
            invalid={Boolean(errors.confirmPassword)}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={handleCreateAccount}
            trailing={
              values.confirmPassword && values.confirmPassword === values.password ? (
                <Ionicons name="checkmark-circle" size={20} color={colors.success} />
              ) : undefined
            }
          />
        </GroupedSection>

        {!passwordError ? <PasswordStrength password={values.password} /> : null}

        <FilledButton
          title={t("Criar conta")}
          onPress={handleCreateAccount}
          loading={loading}
          disabled={Object.values(values).some((value) => !value.trim())}
        />

        <SocialAuthButtons
          mode="register"
          disabled={loading}
          onBusyChange={setSocialBusy}
          onSwitchMode={onSwitchMode}
        />

        <Text style={[styles.legal, { color: colors.textSecondary }]}>
          {t("Ao criar uma conta, aceita os Termos de Utilização e a Política de Privacidade.")}
        </Text>
      </View>
    </PageScroll>
  );
}

/* ---------------------------------------------------------
   Peças partilhadas pelas duas páginas
--------------------------------------------------------- */

// Campo do formulário de entrada: só o texto de ajuda dentro do campo, sem rótulo ao lado,
// como no início de sessão das contas Apple. Fica a vermelho quando tem erro.
const AuthField = forwardRef<TextInputInstance, TextInputProps & { invalid?: boolean; trailing?: React.ReactNode }>(
  function AuthField({ invalid, trailing, style, ...inputProps }, ref) {
    const colors = useIOSColors();

    return (
      <View style={styles.field}>
        <TextInput
          ref={ref}
          placeholderTextColor={invalid ? colors.error : colors.textTertiary}
          selectionColor={colors.primary}
          style={[styles.fieldInput, { color: colors.text }, style]}
          {...inputProps}
        />
        {trailing}
      </View>
    );
  },
);

function PageScroll({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

// Força da palavra-passe em quatro traços, que se vão acendendo enquanto se escreve.
function PasswordStrength({ password }: { password: string }) {
  const t = useT();
  const colors = useIOSColors();

  let score = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) score++;
  if (/\d/.test(password)) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score++;
  if (password.length < MIN_PASSWORD_LENGTH) score = Math.min(score, 1);

  const levels = [
    { label: t("Use pelo menos {0} caracteres.", [MIN_PASSWORD_LENGTH]), color: colors.textTertiary },
    { label: t("Fraca"), color: colors.error },
    { label: t("Razoável"), color: colors.warning },
    { label: t("Boa"), color: colors.primary },
    { label: t("Forte"), color: colors.success },
  ];
  const level = password ? levels[score] : levels[0];

  return (
    <View style={styles.strength}>
      <View style={styles.strengthBars}>
        {[1, 2, 3, 4].map((step) => (
          <View
            key={step}
            style={[styles.strengthBar, { backgroundColor: password && score >= step ? level.color : colors.input }]}
          />
        ))}
      </View>
      <Text style={[styles.strengthLabel, { color: password ? level.color : colors.textSecondary }]}>
        {level.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  column: {
    flex: 1,
    width: "100%",
    maxWidth: MAX_WIDTH,
    alignSelf: "center",
  },
  header: {
    alignItems: "center",
    paddingTop: 28,
    paddingHorizontal: 24,
  },
  titles: {
    alignSelf: "stretch",
    height: 96,
    marginTop: 14,
    marginBottom: 12,
  },
  titleLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  title: {
    ...Typography.largeTitle,
    textAlign: "center",
  },
  subtitle: {
    ...Typography.body,
    textAlign: "center",
    marginTop: 6,
  },
  switch: {
    flexDirection: "row",
    height: 40,
    borderRadius: 20,
    borderCurve: "continuous",
    padding: 2,
    marginHorizontal: 16,
    marginBottom: 20,
  },
  switchThumb: {
    position: "absolute",
    top: 2,
    left: 2,
    bottom: 2,
    borderRadius: 18,
    borderCurve: "continuous",
    boxShadow: "0 3px 8px rgba(0, 0, 0, 0.12), 0 1px 1px rgba(0, 0, 0, 0.04)",
  },
  switchSegment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  switchLabel: {
    ...Typography.subheadline,
    fontWeight: "600",
  },
  field: {
    minHeight: 52,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  fieldInput: {
    ...Typography.body,
    flex: 1,
    alignSelf: "stretch",
    paddingVertical: 0,
  },
  page: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 32,
  },
  centered: {
    alignItems: "center",
    marginTop: 20,
  },
  legal: {
    ...Typography.footnote,
    textAlign: "center",
    marginTop: 20,
    marginHorizontal: 16,
  },
  strength: {
    marginTop: -24,
    marginBottom: 24,
    marginHorizontal: 16,
    gap: 6,
  },
  strengthBars: {
    flexDirection: "row",
    gap: 6,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  strengthLabel: {
    ...Typography.footnote,
  },
});
