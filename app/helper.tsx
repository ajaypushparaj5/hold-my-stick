import React, { useState, useRef, useEffect } from "react";
import { useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import { Screen, Button, Card, Copy, Field, useWords, call } from "../src/ui";
import { useRecovery, update } from "../src/storage";
import { api } from "../src/api";
import { logOnce } from "../src/domain";
import { urgent } from "../src/intents";
import { speak } from "../src/voice";
import { Mic } from "../src/Mic";
import { description } from "../src/ReviewCard";
export default function Helper() {
  const s = useRecovery(),
    w = useWords(),
    { q } = useLocalSearchParams<{ q?: string }>(),
    [text, T] = useState(""),
    [reply, R] = useState(""),
    [alarm, A] = useState(false),
    [busy, B] = useState(false),
    turn = useRef(0);
  async function ask(message: string) {
    if (!message.trim()) return;
    const id = ++turn.current;
    T(message);
    A(false);
    B(true);
    R("");
    function warn() {
      A(true);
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
        items: s.active,
      });
      if (id !== turn.current) return;
      if (result.urgent) {
        warn();
        return;
      }
      const item = s.active[result.source],
        quote =
          item &&
          s.visits.find((v) => v.id === item.visit)?.segments[item.source]
            ?.text;
      const answer = item
        ? [description(item), quote].filter(Boolean).join("\n")
        : w("unknown");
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
  useEffect(() => {
    if (q) void ask(q);
    return () => {
      turn.current++;
    };
  }, [q]);
  return (
    <Screen title={w("helper")}>
      <Mic onFinal={(value) => void ask(value)} />
      <Field multiline label={w("question")} value={text} onChangeText={T} />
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
          {alarm && (
            <Button primary label={w("emergency")} onPress={() => call(true)} />
          )}
        </Card>
      )}
    </Screen>
  );
}
