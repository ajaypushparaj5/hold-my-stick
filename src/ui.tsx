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
import { router } from "expo-router";
import { current, useRecovery } from "./storage";
import { translate, type Word } from "./strings";
import { config } from "./config";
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
const colours = {
  ink: "#17392f",
  moss: "#195943",
  paper: "#f8f7ef",
  border: "#b7c5b5",
};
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
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  round?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary && { backgroundColor: colours.moss },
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
}: {
  title: string;
  children: React.ReactNode;
  home?: boolean;
}) {
  const w = useWords();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colours.paper }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.page}
      >
        {!home && (
          <Button
            label={"‹  " + w("back")}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
            }
          />
        )}
        <Text accessibilityRole="header" style={styles.heading}>
          {title}
        </Text>
        {children}
      </ScrollView>
      <View style={styles.bottom}>
        <Button label={w("help")} onPress={() => call()} />
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  page: {
    gap: 16,
    padding: 20,
    paddingBottom: 32,
    width: "100%",
    maxWidth: 720,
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
    minHeight: 212,
    minWidth: 212,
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
  },
});
