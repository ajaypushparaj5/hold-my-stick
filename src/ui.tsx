import React from "react";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  StyleSheet,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, usePathname } from "expo-router";
import { current, update, useRecovery } from "./storage";
import { translate, type Word } from "./strings";
import { config } from "./config";
import { silence } from "./voice";
export const useWords = () => {
  const s = useRecovery();
  return (k: Word) => translate(s.language, k);
};
export const t = (k: Word) => translate(current().language, k);
export function problem(e?: unknown) {
  Alert.alert(
    t("error"),
    String(e).includes("stale") ? t("refresh") : t("service"),
  );
}
export const run = (task: () => Promise<unknown>) => {
  void task().catch(problem);
};
export function ask(title: string, work: () => void) {
  Alert.alert(title, "", [
    { text: t("cancel"), style: "cancel" },
    { text: t("allow"), onPress: work },
  ]);
}
export function call(emergency = false) {
  const phone = emergency ? config.emergency : current().contact;
  if (!phone || !/^\+?[\d ()-]{3,25}$/.test(phone)) {
    Alert.alert(t("noContact"));
    return;
  }
  run(() => Linking.openURL("tel:" + phone.replace(/[^+\d]/g, "")));
}
export const colours = {
  ink: "#182f28",
  moss: "#205344",
  paper: "#f7f8f3",
  border: "#bccdc1",
};
export function changeLanguage(language: "ml" | "en") {
  if (current().language !== language) void silence().catch(() => {});
  update((state) => ({ ...state, language, languageChosen: true }));
}
export function Copy({
  children,
  small = false,
}: {
  children: React.ReactNode;
  small?: boolean;
}) {
  return (
    <Text selectable style={[styles.copy, small && { color: "#425746" }]}>
      {children}
    </Text>
  );
}
export function Card({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}
export function Button({
  label,
  onPress,
  primary = false,
  disabled = false,
  round = false,
  fill,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  round?: boolean;
  fill?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary && { backgroundColor: fill ?? colours.moss, borderColor: fill ?? colours.moss },
        round && styles.circle,
        { opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
      ]}
    >
      <Text
        style={[
          styles.copy,
          { color: primary ? "white" : colours.ink, textAlign: "center" },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Copy>{label}</Copy>
      <TextInput
        accessibilityLabel={label}
        {...props}
        style={[styles.input, props.style]}
      />
    </View>
  );
}
export function Screen({
  title,
  children,
  home = false,
  hideLanguage = false,
}: {
  title?: string;
  children: React.ReactNode;
  home?: boolean;
  hideLanguage?: boolean;
}) {
  const w = useWords();
  const { language } = useRecovery();
  const pathname = usePathname();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colours.paper }}>
      <View style={[styles.navigation, home && { justifyContent: "flex-end" }]}>
        {!home && (
          <ShellButton
            label={"‹  " + w("back")}
            onPress={() => router.canGoBack() ? router.back() : router.replace("/")}
          />
        )}
        {!hideLanguage && (
          <ShellButton
            label={w("changeLang")}
            onPress={() => changeLanguage(language === "en" ? "ml" : "en")}
          />
        )}
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.page}
      >
        {title && <Heading>{title}</Heading>}
        {children}
      </ScrollView>
      <View style={styles.bottom}>
        <ShellButton
          label={w(pathname === "/helper" ? "trustedContact" : "helpHub")}
          onPress={() => pathname === "/helper"
            ? ask(w("trustedContact"), () => call())
            : router.push("/helper")}
        />
      </View>
    </SafeAreaView>
  );
}
export function Heading({ children }: { children: React.ReactNode }) {
  return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>;
}
export function ShellButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.shellButton, pressed && { opacity: 0.72 }]}
    >
      <Text style={styles.shellLabel}>{label}</Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  navigation: {
    width: "100%",
    maxWidth: 1120,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 4,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
  },
  page: {
    gap: 16,
    padding: 20,
    paddingBottom: 32,
    width: "100%",
    maxWidth: 1120,
    alignSelf: "center",
  },
  heading: { fontFamily: "NotoBold", fontSize: 34, color: colours.ink },
  copy: { fontFamily: "Noto", fontSize: 24, color: colours.ink },
  button: {
    minHeight: 72,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colours.moss,
    backgroundColor: "#edf3e6",
  },
  circle: {
    minHeight: 150,
    width: "58%",
    maxWidth: 320,
    alignSelf: "center",
    borderRadius: 140,
    padding: 30,
  },
  card: {
    padding: 18,
    gap: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colours.border,
    backgroundColor: "white",
  },
  input: {
    minHeight: 72,
    borderWidth: 1.5,
    borderColor: colours.border,
    borderRadius: 14,
    padding: 12,
    color: colours.ink,
    fontSize: 24,
    fontFamily: "Noto",
    backgroundColor: "white",
  },
  bottom: {
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderColor: colours.border,
    alignItems: "center",
  },
  shellButton: {
    borderRadius: 14,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 8,
    justifyContent: "center",
    backgroundColor: "#e8efe7",
    maxWidth: "100%",
  },
  shellLabel: {
    fontFamily: "NotoBold",
    fontSize: 17,
    color: colours.ink,
    textAlign: "center",
  },
});
