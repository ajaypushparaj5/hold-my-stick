import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Screen, Button, Copy, Heading, ShellButton, changeLanguage, colours, useWords } from "../src/ui";
import { useRecovery } from "../src/storage";
import { Mic } from "../src/Mic";
import { intent } from "../src/intents";
import { silence, speak } from "../src/voice";
import { occurrences } from "../src/domain";
import Settings from "./settings";

const categories = [
  { id: "exercise", route: "/exercise", label: "exercise", icon: "↗", colour: "#e2eee4" },
  { id: "medicine", route: "/medicine", label: "medicineCategory", icon: "+", colour: "#eeefdb" },
  { id: "helper", route: "/helper", label: "helpHub", icon: "?", colour: "#efe5d8" },
  { id: "notes", route: "/notes", label: "doctorInstructions", icon: "≡", colour: "#e4ecef" },
] as const;

function openCategory(id: (typeof categories)[number]["id"]) {
  const category = categories.find((item) => item.id === id);
  if (category) router.push(category.route);
}

function CategoryGrid() {
  const w = useWords();
  const { width, fontScale } = useWindowDimensions();
  const rows = width >= 960 && fontScale <= 1.2
    ? [categories]
    : [categories.slice(0, 2), categories.slice(2)];
  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View style={styles.row} key={row[0].id}>
          {row.map((tile) => (
            <Pressable
              key={tile.id}
              accessibilityRole="button"
              accessibilityLabel={w(tile.label)}
              onPress={() => openCategory(tile.id)}
              style={({ pressed }) => [
                styles.tile,
                { backgroundColor: tile.colour, opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <View accessible={false} accessibilityElementsHidden style={styles.badge}>
                <Text style={styles.symbol}>{tile.icon}</Text>
              </View>
              <Text style={styles.tileText}>{w(tile.label)}</Text>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

function ChooseLanguage() {
  return (
    <Screen home hideLanguage>
      <View style={styles.language}>
        <Heading>Choose your language</Heading>
        <Heading>ഭാഷ തിരഞ്ഞെടുക്കുക</Heading>
        <Button label="English" onPress={() => changeLanguage("en")} />
        <Button label="മലയാളം" onPress={() => changeLanguage("ml")} />
      </View>
    </Screen>
  );
}

export default function Home() {
  const s = useRecovery();
  const w = useWords();
  const [now, setNow] = useState(() => new Date());
  const [welcoming, setWelcoming] = useState(false);
  const heardWelcome = useRef(false);
  const welcome = w("welcomeMessage");
  useFocusEffect(useCallback(() => {
    setNow(new Date());
    const interval = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(interval);
  }, []));
  useFocusEffect(useCallback(() => {
    if (!s.onboarded || !s.welcomeAudio || heardWelcome.current) return;
    heardWelcome.current = true;
    setWelcoming(true);
    speak(welcome, () => setWelcoming(false));
    return () => {
      setWelcoming(false);
      void silence().catch(() => {});
    };
  }, [s.onboarded, s.welcomeAudio, welcome]));
  useEffect(() => {
    if (!welcoming) return;
    const timer = setTimeout(() => setWelcoming(false), 20000);
    return () => clearTimeout(timer);
  }, [welcoming]);
  if (!s.onboarded && !s.languageChosen) return <ChooseLanguage />;
  if (!s.onboarded) return <Settings home />;
  const next = occurrences(s.active, now)
    .filter((row) => row.at >= now && !s.events.some((event) => event.id === row.id))
    .sort((a, b) => +a.at - +b.at || a.id.localeCompare(b.id))[0];
  function handle(text: string) {
    switch (intent(text)) {
      case "next":
        openCategory(next ? "medicine" : "notes");
        break;
      case "call":
        openCategory("helper");
        break;
      case "read":
        speak(
          s.active
            .map((i) =>
              [i.label, i.dose, i.instruction, ...i.times]
                .filter(Boolean)
                .join(" "),
            )
            .join(". ") || w("noPlan"),
        );
        break;
      case "record":
        router.push("/record");
        break;
      case "notes":
        openCategory("notes");
        break;
      case "exercise":
        openCategory("exercise");
        break;
      case "medicine":
      case "taken":
        openCategory("medicine");
        break;
      default:
        router.push({ pathname: "/helper", params: { q: text } });
    }
  }
  return (
    <Screen home title={w("brand")}>
      <Text style={styles.welcome}>{welcome}</Text>
      {welcoming && (
        <ShellButton label={w("stopAudio")} onPress={() => {
          setWelcoming(false);
          void silence().catch(() => {});
        }} />
      )}
      <Mic round onFinal={handle} onPress={() => setWelcoming(false)} />
      {next && (
        <Pressable
          accessibilityRole="button"
          onPress={() => openCategory("medicine")}
          style={styles.next}
        >
          <Text style={styles.nextLabel}>{w("nextMedicine")}</Text>
          <Text style={styles.tileText}>{next.time} · {next.item.label}</Text>
        </Pressable>
      )}
      <CategoryGrid />
      {s.drafts.length > 0 && (
        <Button
          primary
          label={w("review") + " · " + s.drafts.length}
          onPress={() => router.push("/review")}
        />
      )}
      <View style={styles.links}>
        <ShellButton label={w("caregiver")} onPress={() => router.push("/caregiver")} />
        <ShellButton label={w("settings")} onPress={() => router.push("/settings")} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  welcome: { fontFamily: "Noto", fontSize: 17, color: "#425b51" },
  language: { gap: 14, paddingVertical: 24 },
  grid: { gap: 12 },
  row: { flexDirection: "row", gap: 12 },
  tile: {
    flex: 1,
    minWidth: 0,
    minHeight: 105,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colours.border,
    padding: 12,
    gap: 6,
  },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffffb8",
  },
  symbol: { fontSize: 22, fontWeight: "700", color: colours.moss },
  tileText: { fontFamily: "NotoBold", fontSize: 20, color: colours.ink },
  next: { borderRadius: 16, padding: 12, backgroundColor: "#edf2e8", gap: 3 },
  nextLabel: { fontFamily: "Noto", fontSize: 16, color: "#425b51" },
  links: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
