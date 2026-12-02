import React, { useState, useRef, useEffect } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  Button,
  Card,
  Copy,
  Field,
  useWords,
  ask as confirm,
  call,
} from "../src/ui";
import {
  BilingualLabel,
  FeatureAction,
  FeatureGrid,
  FeatureScreen,
  featureTheme,
} from "../src/FeatureScreen";
import { View, StyleSheet } from "react-native";
import { useRecovery, update } from "../src/storage";
import { api } from "../src/api";
import { logOnce } from "../src/domain";
import { helpDestination, urgent } from "../src/intents";
import { speak } from "../src/voice";
import { Mic } from "../src/Mic";
import { description } from "../src/ReviewCard";
export default function Helper() {
  const s = useRecovery(),
    w = useWords(),
    { q, mode } = useLocalSearchParams<{ q?: string; mode?: string }>(),
    [panel, setPanel] = useState<
      "askQuestion" | "reportDiscomfort" | "communityHelp" | null
    >(q ? "askQuestion" : mode === "discomfort" ? "reportDiscomfort" : null),
    [text, T] = useState(""),
    [reply, R] = useState(""),
    [busy, B] = useState(false),
    turn = useRef(0);
  async function ask(message: string) {
    if (!message.trim()) return;
    const id = ++turn.current;
    T(message);
    B(true);
    R("");
    function warn() {
      R(w("urgent"));
      speak(w("urgent"));
      update((v) =>
        logOnce(v, {
          id: randomUUID(),
          kind: "warning",
          label: message,
          at: new Date().toISOString(),
        }),
      );
    }
    try {
      if (urgent(message)) {
        warn();
        return;
      }
      const result = await api("/helper", "POST", {
        question: message,
        items: s.active.map((item) => ({
          kind: item.kind,
          label: item.label,
          instruction: item.instruction,
          quote:
            item.quote ||
            s.visits.find((visit) => visit.id === item.visit)?.segments[
              item.source
            ]?.text,
          sourceType: s.prescriptions?.some((photo) => photo.id === item.visit)
            ? "prescription"
            : "consultation",
        })),
      });
      if (id !== turn.current) return;
      if (result.urgent) {
        warn();
        return;
      }
      const item = s.active[result.source];
      const answer = item ? description(item) : w("unknown");
      R(answer);
      speak(answer);
    } catch {
      if (id === turn.current) {
        R(w("unknown"));
        speak(w("unknown"));
      }
    } finally {
      if (id === turn.current) B(false);
    }
  }
  function heard(value: string) {
    const destination = helpDestination(value);
    if (destination) {
      speak(
        w(
          destination === "/exercise"
            ? "exercise"
            : destination === "/medicine"
              ? "medicine"
              : "doctorInstructions",
        ),
      );
      router.push(destination);
      return;
    }
    if (panel !== "reportDiscomfort") setPanel("askQuestion");
    void ask(value);
  }
  useEffect(() => {
    if (q) {
      setPanel("askQuestion");
      void ask(q);
    }
    return () => {
      turn.current++;
    };
  }, [q]);
  const theme = featureTheme.helper;
  const contact = () => confirm(w("callFamily"), () => call());
  const emergency = () => confirm(w("emergency"), () => call(true));
  function closePanel() {
    turn.current++;
    setPanel(null);
    T("");
    R("");
    B(false);
  }
  return (
    <FeatureScreen
      title={w(panel ?? "helpHub")}
      read={w(panel ?? "helpPrompt")}
      onBack={panel ? closePanel : undefined}
    >
      {!panel && (
        <>
          <View style={[styles.hero, { backgroundColor: theme.tint }]}>
            <Mic round fill={theme.accent} onFinal={heard} />
            <BilingualLabel label="helpPrompt" hero />
          </View>
          <FeatureGrid
            theme={theme}
            actions={[
              {
                label: "askQuestion",
                icon: "◯",
                onPress: () => setPanel("askQuestion"),
              },
              {
                label: "reportDiscomfort",
                icon: "♡",
                onPress: () => setPanel("reportDiscomfort"),
              },
              { label: "callFamily", icon: "♧", onPress: contact },
              {
                label: "communityHelp",
                icon: "♧",
                onPress: () => setPanel("communityHelp"),
              },
            ]}
          />
        </>
      )}
      {panel === "communityHelp" && <Copy>{w("communityTip")}</Copy>}
      {(panel === "askQuestion" || panel === "reportDiscomfort") && (
        <>
          <Mic fill={theme.accent} onFinal={heard} />
          <Copy small>{w("helpVoiceTip")}</Copy>
          <Field
            multiline
            label={w("question")}
            value={text}
            onChangeText={T}
          />
          <Button
            primary
            disabled={busy || !text.trim()}
            label={w(busy ? "processing" : "ask")}
            onPress={() => void ask(text)}
          />
          {reply && (
            <Card>
              <Copy>{reply}</Copy>
              <Button label={w("repeat")} onPress={() => speak(reply)} />
            </Card>
          )}
        </>
      )}
      {panel && <Button label={w("callFamily")} onPress={contact} />}
      <FeatureAction
        label={w("emergency")}
        color="#a33738"
        outline
        onPress={emergency}
      />
    </FeatureScreen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 20, padding: 14, gap: 9 },
});
