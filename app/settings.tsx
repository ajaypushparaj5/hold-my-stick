import React, { useState, useEffect } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import * as Speech from "expo-speech";
import { Screen, Button, Field, useWords, run } from "../src/ui";
import { setKey } from "../src/api";
import { update, useRecovery } from "../src/storage";
import { permission, reconcile } from "../src/reminders";
import { speak } from "../src/voice";
export default function Settings({ home = false }: { home?: boolean }) {
  const s = useRecovery(),
    w = useWords(),
    [phone, setPhone] = useState(s.contact),
    [secret, setSecret] = useState("");
  return (
    <Screen home={home} title={w(s.onboarded ? "settings" : "welcome")}>
      <Button
        label={w("welcomeAudio") + " · " + w(s.welcomeAudio ? "enabled" : "disabled")}
        onPress={() => update((v) => ({ ...v, welcomeAudio: !v.welcomeAudio }))}
      />
      <Field
        label={w("contact")}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      <Field
        label={w("key")}
        value={secret}
        onChangeText={setSecret}
        secureTextEntry
        autoCapitalize="none"
      />
      <Button
        label={w("voiceTest")}
        onPress={() =>
          run(async () => {
            const voices = await Speech.getAvailableVoicesAsync();
            if (!voices.some((v) => v.language.startsWith(s.language))) {
              Alert.alert(w("voiceMissing"));
              return;
            }
            speak(w("welcome"));
          })
        }
      />
      <Button
        label={w("permission")}
        onPress={() =>
          run(async () => {
            if (!(await permission())) Alert.alert(w("notificationDenied"));
            else await reconcile();
          })
        }
      />
      <Button
        primary
        label={w(s.onboarded ? "save" : "ready")}
        onPress={() =>
          run(async () => {
            if (phone && !/^\+?[\d ()-]{3,25}$/.test(phone)) {
              Alert.alert(w("invalid"));
              return;
            }
            if (secret.trim()) await setKey(secret.trim());
            update((v) => ({ ...v, onboarded: true, contact: phone.trim() }));
            router.replace("/");
          })
        }
      />
      <Button label={w("pair")} onPress={() => router.push("/caregiver")} />
    </Screen>
  );
}
