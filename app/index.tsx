import React from "react";
import { router } from "expo-router";
import { Screen, Button, Copy, useWords, call } from "../src/ui";
import { update, useRecovery } from "../src/storage";
import { Mic } from "../src/Mic";
import { intent } from "../src/intents";
import { speak } from "../src/voice";
import Settings from "./settings";
export default function Home() {
  const s = useRecovery(),
    w = useWords();
  if (!s.onboarded) return <Settings />;
  function handle(text: string) {
    switch (intent(text)) {
      case "call":
        call();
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
        router.push("/notes");
        break;
      case "exercise":
        router.push("/exercise");
        break;
      case "medicine":
      case "taken":
        router.push("/medicine");
        break;
      default:
        router.push({ pathname: "/helper", params: { q: text } });
    }
  }
  return (
    <Screen home title={w("brand")}>
      {s.mode === "circle" ? <Mic round onFinal={handle} /> : null}
      {s.mode === "buttons" &&
        (["exercise", "medicine", "helper", "notes"] as const).map((page) => (
          <Button
            key={page}
            label={w(page)}
            onPress={() => router.push(("/" + page) as "/exercise")}
          />
        ))}
      {s.drafts.length > 0 && (
        <Button
          primary
          label={w("review") + " · " + s.drafts.length}
          onPress={() => router.push("/review")}
        />
      )}
      <Button
        label={
          w("switch") + " · " + w(s.mode === "circle" ? "buttons" : "circle")
        }
        onPress={() =>
          update((v) => ({
            ...v,
            mode: v.mode === "circle" ? "buttons" : "circle",
          }))
        }
      />
      <Button
        label={w("caregiver")}
        onPress={() => router.push("/caregiver")}
      />
      <Button label={w("settings")} onPress={() => router.push("/settings")} />
    </Screen>
  );
}
