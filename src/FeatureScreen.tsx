import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useRecovery } from "./storage";
import { translate, type Word } from "./strings";
import { speak } from "./voice";
import { changeLanguage } from "./ui";

export const featureTheme = {
  exercise: { accent: "#247566", tint: "#eef4f2" },
  medicine: { accent: "#4d70a7", tint: "#f0f4fa" },
  helper: { accent: "#79569a", tint: "#f7f3fa" },
  notes: { accent: "#87642d", tint: "#f8f5ef" },
};
type Theme = (typeof featureTheme)[keyof typeof featureTheme];
type Action = { label: Word; icon: string; onPress: () => void };

export function FeatureScreen({
  title,
  read,
  onBack,
  children,
}: {
  title: string;
  read: string;
  onBack?: () => void;
  children: React.ReactNode;
}) {
  const { language } = useRecovery();
  const w = (key: Word) => translate(language, key);
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable
          style={styles.headerButton}
          accessibilityRole="button"
          accessibilityLabel={w("back")}
          onPress={
            onBack ??
            (() => (router.canGoBack() ? router.back() : router.replace("/")))
          }
        >
          <Text style={styles.headerIcon}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Pressable
          style={styles.headerButton}
          accessibilityRole="button"
          accessibilityLabel={w("repeat")}
          onPress={() => speak(read)}
        >
          <Text style={styles.headerIcon}>◖))</Text>
        </Pressable>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {children}
      </ScrollView>
      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          style={styles.footerButton}
          onPress={() => changeLanguage(language === "ml" ? "en" : "ml")}
        >
          <Text style={styles.footerLabel}>{w("changeLang")}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

export function BilingualLabel({
  label,
  hero = false,
}: {
  label: Word;
  hero?: boolean;
}) {
  const { language } = useRecovery();
  return (
    <>
      <Text style={hero ? styles.heroTitle : styles.actionTitle}>
        {translate(language, label)}
      </Text>
      <Text
        style={styles.subtitle}
        accessibilityLanguage={language === "ml" ? "en-IN" : "ml-IN"}
      >
        {translate(language === "ml" ? "en" : "ml", label)}
      </Text>
    </>
  );
}

export function FeatureHero({
  theme,
  label,
  icon,
  children,
}: {
  theme: Theme;
  label: Word;
  icon?: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={[styles.hero, { backgroundColor: theme.tint }]}>
      {icon && (
        <Text
          accessible={false}
          style={[styles.heroIcon, { color: theme.accent }]}
        >
          {icon}
        </Text>
      )}
      <BilingualLabel label={label} hero />
      {children}
    </View>
  );
}

export function FeatureGrid({
  theme,
  actions,
}: {
  theme: Theme;
  actions: Action[];
}) {
  const { language } = useRecovery();
  return (
    <View style={styles.grid}>
      {actions
        .filter((_, i) => i % 2 === 0)
        .map((first, i) => (
          <View style={styles.row} key={first.label}>
            {actions.slice(i * 2, i * 2 + 2).map((action) => (
              <Pressable
                key={action.label}
                accessibilityRole="button"
                accessibilityLabel={translate(language, action.label)}
                onPress={action.onPress}
                style={({ pressed }) => [
                  styles.tile,
                  pressed && { backgroundColor: theme.tint },
                ]}
              >
                <Text
                  accessible={false}
                  style={[styles.tileIcon, { color: theme.accent }]}
                >
                  {action.icon}
                </Text>
                <BilingualLabel label={action.label} />
              </Pressable>
            ))}
          </View>
        ))}
    </View>
  );
}

export function FeatureAction({
  label,
  onPress,
  color,
  outline = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  color: string;
  outline?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        {
          borderColor: color,
          backgroundColor: outline ? "white" : color,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <Text style={[styles.actionText, { color: outline ? color : "#ffffff" }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const ink = "#202426";
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 4,
  },
  headerButton: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  headerIcon: { fontSize: 23, color: ink },
  title: {
    flex: 1,
    fontFamily: "NotoBold",
    fontSize: 24,
    lineHeight: 34,
    color: ink,
    textAlign: "center",
  },
  content: {
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 10,
  },
  hero: { borderRadius: 20, padding: 14, gap: 6, alignItems: "stretch" },
  heroIcon: { fontSize: 31, textAlign: "center" },
  heroTitle: {
    fontFamily: "NotoBold",
    fontSize: 25,
    color: ink,
    textAlign: "center",
  },
  subtitle: {
    fontFamily: "Noto",
    fontSize: 13,
    color: "#51575a",
    textAlign: "center",
  },
  grid: { gap: 8 },
  row: { gap: 8, flexDirection: "row" },
  tile: {
    flex: 1,
    minWidth: 0,
    minHeight: 91,
    backgroundColor: "#f3f3f3",
    borderRadius: 14,
    padding: 8,
    gap: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  tileIcon: { fontSize: 20 },
  actionTitle: {
    fontFamily: "NotoBold",
    fontSize: 16,
    color: ink,
    textAlign: "center",
  },
  action: {
    minHeight: 48,
    alignSelf: "stretch",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: "center",
  },
  actionText: { fontFamily: "NotoBold", fontSize: 17, textAlign: "center" },
  footer: { alignItems: "center" },
  footerButton: {
    minHeight: 48,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  footerLabel: { color: "#3f5051", fontFamily: "NotoBold", fontSize: 14 },
});
