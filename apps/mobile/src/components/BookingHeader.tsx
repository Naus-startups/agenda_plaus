import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

import { tapFeedback } from "@/services/haptics";
import { useThemed, type ThemeRoles } from "@/theme/roles";
import { useT } from "@/i18n";

const STEPS = ["Serviço", "Profissional", "Data", "Confirmar"] as const;

/*
 * O topo dos quatro passos da marcação, igual em todos, como numa barra de navegação do
 * iOS: botão de voltar redondo, título centrado e, por baixo, os passos em cápsulas — os
 * feitos e o atual a azul. Um só indicador de progresso (sem o "1/4" à parte).
 */
export function BookingHeader({ step, title, onBack }: { step: 1 | 2 | 3 | 4; title: string; onBack: () => void }) {
  const t = useT();
  const { tc, styles } = useThemed(createStyles);

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <Pressable
          onPress={() => {
            tapFeedback();
            onBack();
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("Voltar")}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={22} color={tc.fg("#000000")} />
        </Pressable>

        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>

        <View style={styles.side} />
      </View>

      <View style={styles.steps} accessibilityLabel={`${step} / ${STEPS.length}`}>
        {STEPS.map((label, index) => {
          const reached = index < step;
          const current = index === step - 1;
          return (
            <View key={label} style={styles.step}>
              <View style={[styles.capsule, reached && styles.capsuleReached]} />
              <Text style={[styles.stepLabel, reached && styles.stepLabelReached, current && styles.stepLabelCurrent]} numberOfLines={1}>
                {t(label)}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (tc: ThemeRoles) =>
  StyleSheet.create({
    wrapper: {
      marginBottom: 24,
    },

    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    back: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: tc.bg("#FFFFFF"),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tc.border("rgba(60,60,67,0.18)"),
    },

    side: {
      width: 44,
    },

    title: {
      flex: 1,
      textAlign: "center",
      marginHorizontal: 8,
      fontSize: 17,
      lineHeight: 22,
      fontWeight: "600",
      letterSpacing: -0.41,
      color: tc.fg("#000000"),
    },

    steps: {
      flexDirection: "row",
      gap: 6,
      marginTop: 18,
    },

    step: {
      flex: 1,
    },

    capsule: {
      height: 4,
      borderRadius: 2,
      backgroundColor: tc.bg("#E5E5EA"),
    },

    capsuleReached: {
      backgroundColor: tc.bg("#1451D6"),
    },

    stepLabel: {
      marginTop: 7,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: "400",
      letterSpacing: -0.08,
      color: tc.fg("#AEAEB2"),
    },

    stepLabelReached: {
      color: tc.fg("#636366"),
    },

    stepLabelCurrent: {
      fontWeight: "600",
      color: tc.fg("#1451D6"),
    },

    pressed: {
      opacity: 0.6,
    },
  });
