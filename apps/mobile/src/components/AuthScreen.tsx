import React, { forwardRef, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Keyboard,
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
  type ViewInstance,
  type TextInputInstance,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { GroupedSection, useIOSColors } from "@/components/ios";
import { BRAND_BLUE, BrandIcon } from "@/components/Brand";
import { EmailVerificationBanner } from "@/components/EmailVerificationBanner";
import { SocialAuthButtons } from "@/components/SocialAuthButtons";
import { Typography } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { translate, useT } from "@/i18n";
import { useAuth } from "../contexts/AuthContext";
import { useFavorites } from "../contexts/FavoritesContext";
import { ApiRequestError, takeNewAccount } from "../services/api-client";
import { login, register, type SocialMode } from "../services/auth";
import { tapFeedback } from "../services/haptics";

/*
 * Entrar e Criar conta no mesmo ecrã. Por cima, num fundo azul da marca, ficam o logótipo
 * e o título; por baixo sobe uma folha (como as do iOS) com o seletor e os formulários,
 * como duas páginas lado a lado. Passa-se de uma
 * para a outra a deslizar com o dedo ou tocando no seletor do topo; o seletor, o título
 * e as próprias páginas acompanham o dedo a cada instante (não só quando a página
 * assenta), por isso dá para começar a deslizar, mudar de ideias e voltar.
 */

const PAGES: SocialMode[] = ["login", "register"];
const MAX_WIDTH = 540;
// A API exige pelo menos 8 caracteres — validar o mesmo aqui evita um erro só depois de enviar.
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Espaço que se deixa por baixo do campo onde se escreve: chega para ver o campo seguinte.
const FIELD_MARGIN = 64;

function useKeyboardOpen() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // O Android só avisa depois de o teclado abrir ou fechar.
    const ios = Platform.OS === "ios";
    const show = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", () => setOpen(true));
    const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return open;
}

export function AuthScreen({ initialMode }: { initialMode: SocialMode }) {
  const colors = useIOSColors();
  const isDark = useColorScheme() === "dark";
  const keyboardOpen = useKeyboardOpen();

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

  const rise = (index: number, distance = 16) => ({
    opacity: entrance[index],
    transform: [{ translateY: entrance[index].interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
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
    <View style={[styles.screen, { backgroundColor: isDark ? "#081A5C" : BRAND_BLUE }]}>
      <StatusBar barStyle="light-content" />
      <BlueBackdrop />

      <SafeAreaView style={styles.flex} edges={["top"]}>
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          <View style={styles.column} onLayout={onLayout}>
            {/* Com o teclado aberto o topo recolhe: num telefone pequeno, ou com um teclado alto,
                não sobrava espaço para os campos. */}
            <Animated.View style={rise(0)}>{keyboardOpen ? null : <Header progress={progress} />}</Animated.View>

            <Animated.View style={[styles.sheet, { backgroundColor: colors.background }, rise(1, 60)]}>
              <View style={[styles.grabber, { backgroundColor: colors.textTertiary }]} />

              <EmailVerificationBanner />

              <ModeSwitch progress={progress} page={page} onSelect={goTo} />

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
            </Animated.View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

/* ---------------------------------------------------------
   Fundo azul do topo: gradiente da marca com anéis suaves e o verde do "+"
--------------------------------------------------------- */

function BlueBackdrop() {
  const isDark = useColorScheme() === "dark";

  // Um "mesh gradient" como os fundos da Apple: a base azul da marca, mais clara em cima, com
  // luzes de verde-menta (o "+" do logótipo), azul-céu e índigo a misturarem-se.
  const mesh = isDark
    ? "radial-gradient(circle at 10% 6%, rgba(143, 255, 199, 0.26) 0%, transparent 38%), " +
      "radial-gradient(circle at 95% 12%, rgba(64, 156, 255, 0.5) 0%, transparent 46%), " +
      "radial-gradient(circle at 55% 48%, rgba(94, 92, 230, 0.5) 0%, transparent 55%), " +
      "linear-gradient(165deg, #1F5CF0 0%, #1238A8 55%, #081A5C 100%)"
    : "radial-gradient(circle at 8% 4%, rgba(143, 255, 199, 0.32) 0%, transparent 34%), " +
      "radial-gradient(circle at 96% 10%, rgba(10, 132, 255, 0.85) 0%, transparent 44%), " +
      "radial-gradient(circle at 70% 70%, rgba(88, 86, 214, 0.6) 0%, transparent 55%), " +
      "linear-gradient(165deg, #1F60F5 0%, #1451D6 45%, #0A2A8F 100%)";

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundImage: mesh }]} />
      {/* Brilho branco suave atrás do ícone, para ele "acender" sobre o azul. */}
      <View
        style={[
          styles.glow,
          {
            width: 300,
            height: 300,
            top: -40,
            alignSelf: "center",
            backgroundImage: "radial-gradient(circle, rgba(255, 255, 255, 0.16) 0%, transparent 60%)",
          },
        ]}
      />
      <View style={[styles.ring, { width: 420, height: 420, top: -190, right: -150 }]} />
      <View style={[styles.ring, { width: 280, height: 280, top: -120, right: -80 }]} />
      <View style={[styles.ring, { width: 260, height: 260, top: 120, left: -170 }]} />
    </View>
  );
}

type Progress = Animated.AnimatedInterpolation<number>;

/* ---------------------------------------------------------
   Topo: ícone e título, que trocam a acompanhar o dedo
--------------------------------------------------------- */

function Header({ progress }: { progress: Progress }) {
  const t = useT();

  const titles = [
    { title: t("Bem-vindo de volta"), subtitle: t("Entre para ver e gerir as suas marcações.") },
    { title: t("Crie a sua conta"), subtitle: t("Marque serviços de beleza em segundos.") },
  ];

  return (
    <View style={styles.header}>
      <View style={styles.iconHalo}>
        <BrandIcon size={64} />
      </View>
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
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
                {item.title}
              </Text>
              <Text style={styles.subtitle} numberOfLines={2}>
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

  return { visible, toggle, hide: () => setVisible(false) };
}

function LoginForm({ active, onSwitchMode }: { active: boolean; onSwitchMode: (mode: SocialMode) => void }) {
  const t = useT();
  const colors = useIOSColors();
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

      // Conta nova: o passo seguinte é indicar a província e o bairro.
      // replace impede voltar ao login com o gesto de recuar.
      router.replace((await takeNewAccount()) ? ("/localizacao" as never) : "/");
    } catch (caught) {
      // A palavra-passe está certa, mas a API não dá sessão antes de o e-mail ser confirmado.
      if (caught instanceof ApiRequestError && caught.code === "EMAIL_NOT_VERIFIED") {
        setError(t(caught.message));
        return;
      }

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
    router.push({ pathname: "/recuperar", params: { email: email.trim() } });
  };

  return (
    <PageScroll active={active}>
      <View importantForAccessibility={active ? "auto" : "no-hide-descendants"} accessibilityElementsHidden={!active}>
        <GroupedSection error={error} style={styles.loginFields}>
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

        {/* Cinzento, por baixo do campo e à direita; fica azul enquanto se toca. */}
        <Pressable accessibilityRole="link" disabled={loading} onPress={handleForgotPassword} hitSlop={10} style={styles.forgot}>
          {({ pressed }) => (
            <Text style={[styles.forgotText, { color: pressed ? colors.primary : colors.textSecondary }]}>
              {t("Esqueceu-se da palavra-passe?")}
            </Text>
          )}
        </Pressable>

        <SubmitButton
          title={t("Entrar")}
          onPress={handleLogin}
          loading={loading}
          ready={EMAIL_PATTERN.test(email.trim()) && password.length > 0}
        />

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

const EMPTY_VALUES: Record<Field, string> = { name: "", email: "", phone: "", password: "", confirmPassword: "" };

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

  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const [socialBusy, setSocialBusy] = useState(false);
  const { visible: showPassword, toggle, hide: hidePassword } = usePasswordToggle();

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

      const { emailSent } = await register({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        phone: values.phone.trim(),
        password: values.password,
      });

      // Conta criada: o formulário fica vazio, para os dados (e a palavra-passe) não estarem
      // lá ao voltar. Se falhar, ficam, para não ter de escrever tudo outra vez.
      Keyboard.dismiss();
      setValues(EMPTY_VALUES);
      setErrors({});
      hidePassword();

      // Só entra na app depois de confirmar o e-mail com o código. Por baixo fica a página de
      // entrar, que é para onde se volta.
      onSwitchMode("login");
      router.push((emailSent ? "/verificar-email" : "/verificar-email?envio=falhou") as never);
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
    <PageScroll active={active}>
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

        <SubmitButton
          title={t("Criar conta")}
          onPress={handleCreateAccount}
          loading={loading}
          ready={Object.keys(validate(values)).length === 0}
        />

        <SocialAuthButtons
          mode="register"
          disabled={loading}
          onBusyChange={setSocialBusy}
          onSwitchMode={onSwitchMode}
        />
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

function PageScroll({ active, children }: { active: boolean; children: React.ReactNode }) {
  // A folha vai até ao fundo do ecrã; o fim do conteúdo fica acima do indicador de início.
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const contentRef = useRef<ViewInstance>(null);
  const offset = useRef(0);

  // A área visível muda sempre que o teclado abre, fecha ou muda de altura (emojis, sugestões,
  // outro teclado). De cada vez, o campo onde se está a escrever volta a ficar à vista.
  const revealFocusedField = (event: LayoutChangeEvent) => {
    const visible = event.nativeEvent.layout.height;
    const input = TextInput.State.currentlyFocusedInput();
    if (!active || !input || !contentRef.current) return;

    input.measureLayout(contentRef.current, (_x, y, _width, height) => {
      const lowest = y + height + FIELD_MARGIN - visible;
      if (offset.current < lowest) scrollRef.current?.scrollTo({ y: Math.min(lowest, y), animated: true });
      else if (offset.current > y) scrollRef.current?.scrollTo({ y, animated: true });
    });
  };

  return (
    <ScrollView
      ref={scrollRef}
      onLayout={revealFocusedField}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={16}
      contentContainerStyle={[styles.page, { paddingBottom: 32 + insets.bottom }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      showsVerticalScrollIndicator={false}
    >
      <View ref={contentRef} collapsable={false}>
        {children}
      </View>
    </ScrollView>
  );
}

// Botão principal das duas páginas. Enquanto falta algo fica cinzento (mas continua a dar
// para tocar e ver o que falta); quando está tudo certo acende no azul do logótipo, com
// brilho e um toque háptico leve.
function SubmitButton({
  title,
  onPress,
  loading,
  ready,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  ready: boolean;
}) {
  const colors = useIOSColors();
  const [scale] = useState(() => new Animated.Value(1));
  const [lit] = useState(() => new Animated.Value(ready ? 1 : 0));
  const wasReady = useRef(ready);

  useEffect(() => {
    Animated.spring(lit, { toValue: ready ? 1 : 0, useNativeDriver: true, speed: 14, bounciness: 0 }).start();
    if (ready && !wasReady.current) tapFeedback();
    wasReady.current = ready;
  }, [ready, lit]);

  const springTo = (toValue: number) =>
    Animated.spring(scale, { toValue, useNativeDriver: true, speed: 40, bounciness: 0 }).start();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: loading, busy: loading }}
      disabled={loading}
      onPress={onPress}
      onPressIn={() => springTo(0.97)}
      onPressOut={() => springTo(1)}
    >
      <Animated.View
        style={[
          styles.submit,
          { backgroundColor: colors.input, transform: [{ scale }] },
          ready ? styles.submitGlow : null,
        ]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: lit }]}>
          <LinearGradient colors={["#2F6BFF", BRAND_BLUE]} style={[StyleSheet.absoluteFill, styles.submitFill]} />
        </Animated.View>
        {loading ? (
          <ActivityIndicator color={ready ? "#FFFFFF" : colors.textSecondary} />
        ) : (
          <Text style={[styles.submitText, { color: ready ? "#FFFFFF" : colors.textTertiary }]}>{title}</Text>
        )}
      </Animated.View>
    </Pressable>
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
    paddingTop: 20,
    paddingHorizontal: 24,
  },
  iconHalo: {
    padding: 4,
    borderRadius: 22,
    borderCurve: "continuous",
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    boxShadow: "0 12px 28px rgba(0, 0, 0, 0.25)",
  },
  ring: {
    position: "absolute",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
  },
  glow: {
    position: "absolute",
    borderRadius: 999,
  },
  sheet: {
    flex: 1,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderCurve: "continuous",
    boxShadow: "0 -10px 30px rgba(0, 0, 0, 0.18)",
  },
  grabber: {
    alignSelf: "center",
    width: 36,
    height: 5,
    borderRadius: 3,
    opacity: 0.5,
    marginTop: 8,
    marginBottom: 16,
  },
  submit: {
    height: 50,
    borderRadius: 12,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  submitFill: {
    borderRadius: 12,
    borderCurve: "continuous",
  },
  submitGlow: {
    boxShadow: "0 10px 24px rgba(20, 81, 214, 0.45)",
  },
  submitText: {
    ...Typography.headline,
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
    color: "#FFFFFF",
    textAlign: "center",
  },
  subtitle: {
    ...Typography.body,
    color: "rgba(255, 255, 255, 0.8)",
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
  },
  loginFields: {
    marginBottom: 12,
  },
  forgot: {
    alignSelf: "flex-end",
    marginRight: 16,
    marginBottom: 24,
  },
  forgotText: {
    ...Typography.footnote,
    fontWeight: "500",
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
