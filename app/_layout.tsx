import React, { useEffect } from "react";
import { AppState } from "react-native";
import { Stack, router } from "expo-router";
import { useFonts } from "expo-font";
import { NotoSansMalayalam_400Regular } from "@expo-google-fonts/noto-sans-malayalam/400Regular";
import { NotoSansMalayalam_700Bold } from "@expo-google-fonts/noto-sans-malayalam/700Bold";
import { config } from "../src/config";
import * as Notifications from "expo-notifications";
import { useRecovery } from "../src/storage";
import { sync } from "../src/api";
import { reconcile } from "../src/reminders";
import { speak } from "../src/voice";
import { t, problem } from "../src/ui";
export default function Layout() {
  const [loaded, fontError] = useFonts({
      Noto: NotoSansMalayalam_400Regular,
      NotoBold: NotoSansMalayalam_700Bold,
    }),
    s = useRecovery();
  useEffect(() => {
    const reconcileNow = () => {
      void reconcile().catch(problem);
    };
    reconcileNow();
    const sub = AppState.addEventListener("change", (a) => {
      if (a === "active") reconcileNow();
    });
    return () => sub.remove();
  }, [s.revision, s.events, s.language]);
  useEffect(() => {
    if (!s.sharing) return;
    const work = () => {
      void sync().catch(() => {});
    };
    work();
    const timer = setInterval(work, config.syncMs);
    return () => clearInterval(timer);
  }, [s.sharing, s.revision, s.drafts, s.events]);
  useEffect(() => {
    const tap = Notifications.addNotificationResponseReceivedListener(() =>
      router.push("/medicine"),
    );
    const heard = Notifications.addNotificationReceivedListener((n) => {
      if (AppState.currentState === "active")
        speak(
          [n.request.content.title, n.request.content.body]
            .filter(Boolean)
            .join(". "),
        );
    });
    return () => {
      tap.remove();
      heard.remove();
    };
  }, []);
  if (!loaded && !fontError) return null;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#f8f7ef" },
      }}
    />
  );
}
