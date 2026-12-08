import React, { useEffect, useRef } from "react";
import { Animated, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { BlurView } from "expo-blur";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useIOSColors } from "@/components/ios";
import { Typography } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

/*
 * A moldura comum dos ecrãs de topo (Início, Favoritos, Marcações), como nas apps da Apple:
 * uma barra translúcida fixa no topo que aparece quando a página sobe, botões redondos para as ações e uma entrada em cascata das secções.
 */

type IconName = React.ComponentProps<typeof Ionicons>["name"];

// Distância de scroll a partir da qual a barra de topo fica opaca e mostra o título.
const COLLAPSE_START = 30;
const COLLAPSE_END = 70;

/* Barra fixa no topo: vidro e título pequeno só depois de a página subir; as ações ficam sempre. */
export function CollapsingTopBar({
  scrollY,
  title,
  left,
  right,
}: {
  scrollY: Animated.Value;
  title: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
}) {
  const colors = useIOSColors();
  const insets = useSafeAreaInsets();
  const opacity = scrollY.interpolate({ inputRange: [COLLAPSE_START, COLLAPSE_END], outputRange: [0, 1], extrapolate: "clamp" });
  const titleShift = scrollY.interpolate({ inputRange: [COLLAPSE_START, COLLAPSE_END], outputRange: [6, 0], extrapolate: "clamp" });

  return (
    <View pointerEvents="box-none" style={[styles.topBar, { height: insets.top + 52 }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]}>
        <BlurView intensity={80} tint="systemChromeMaterial" style={StyleSheet.absoluteFill} />
        <View style={[styles.topBarBorder, { backgroundColor: colors.divider }]} />
      </Animated.View>

      <View pointerEvents="box-none" style={[styles.topBarRow, { marginTop: insets.top }]}>
        <View pointerEvents="box-none" style={styles.topBarSide}>
          {left}
        </View>
        <Animated.Text
          pointerEvents="none"
          style={[styles.topBarTitle, { color: colors.text, opacity, transform: [{ translateY: titleShift }] }]}
          numberOfLines={1}
        >
          {title}
        </Animated.Text>
        <View pointerEvents="box-none" style={[styles.topBarSide, styles.topBarRight]}>
          {right}
        </View>
      </View>
    </View>
  );
}

/* Botão redondo de ícone, com um número opcional (avisos por ler, por exemplo). */
export function CircleButton({
  icon,
  onPress,
  label,
  badge,
  tint,
  elevated,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  badge?: number;
  tint?: string;
  elevated?: boolean;
}) {
  const colors = useIOSColors();
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (toValue: number) =>
    Animated.spring(scale, { toValue, useNativeDriver: true, speed: 40, bounciness: toValue === 1 ? 8 : 0 }).start();

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => spring(0.88)}
      onPressOut={() => spring(1)}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Animated.View
        style={[
          styles.circle,
          elevated && styles.circleElevated,
          { backgroundColor: colors.card, transform: [{ scale }] },
        ]}
      >
        <Ionicons name={icon} size={20} color={tint ?? colors.text} />
        {badge && badge > 0 ? (
          <View style={[styles.badge, { borderColor: colors.background }]}>
            <Text style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text>
          </View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

/*
 * Superfície de vidro (os "materiais" do iOS): desfoca o que está por trás, com um contorno
 * fino de luz e uma sombra suave. É a base dos controlos que flutuam sobre o conteúdo — a
 * pesquisa e os botões do mapa, o cartão do espaço tocado. No Android, onde o desfoque não
 * é fiável, fica um cartão quase opaco com o mesmo contorno.
 */
export function GlassSurface({
  style,
  radius = 22,
  tint,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  radius?: number;
  // Cor por cima do vidro (o botão de filtros ativo fica azul, por exemplo).
  tint?: string;
  children?: React.ReactNode;
}) {
  const colors = useIOSColors();
  const isDark = useColorScheme() === "dark";

  return (
    <View style={[styles.glass, { borderRadius: radius }, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glassClip, { borderRadius: radius }]}>
        {Platform.OS === "ios" ? (
          <BlurView intensity={90} tint={isDark ? "systemThickMaterialDark" : "systemThickMaterialLight"} style={StyleSheet.absoluteFill} />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.card, opacity: 0.97 }]} />
        )}
        {tint ? <View style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} /> : null}
      </View>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.glassClip,
          { borderRadius: radius, borderColor: isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(255, 255, 255, 0.7)" },
          styles.glassEdge,
        ]}
      />
      {children}
    </View>
  );
}

/* Entrada em cascata: cada bloco sobe e aparece um pouco depois do anterior. */
export function Reveal({
  index,
  children,
  distance = 18,
}: {
  index: number;
  children: React.ReactNode;
  distance?: number;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(progress, {
      toValue: 1,
      delay: Math.min(index, 10) * 60,
      useNativeDriver: true,
      speed: 12,
      bounciness: 3,
    }).start();
  }, [index, progress]);

  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  glass: {
    borderCurve: "continuous",
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.14), 0 1px 3px rgba(0, 0, 0, 0.08)",
  },
  glassClip: {
    overflow: "hidden",
    borderCurve: "continuous",
  },
  glassEdge: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
  },
  topBarBorder: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  topBarRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  topBarSide: {
    width: 96,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  topBarRight: {
    justifyContent: "flex-end",
  },
  topBarTitle: {
    ...Typography.headline,
    flex: 1,
    textAlign: "center",
  },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  circleElevated: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  badge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 2,
    backgroundColor: "#FF3B30",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
