import React, { useEffect, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { randomUUID } from "expo-crypto";
import { visionAdapter } from "./vision";
import { type VisionPrescription, logOnce } from "./domain";
import { update } from "./storage";
import { Button, Copy, useWords, run } from "./ui";
import { speak } from "./voice";
export function TrackedExercise({
  prescription,
  label,
}: {
  prescription: VisionPrescription;
  label: string;
}) {
  const adapter = useMemo(visionAdapter, []),
    w = useWords(),
    [count, C] = useState(0),
    [tracking, T] = useState(false),
    [running, R] = useState(false);
  const token = React.useRef("");
  const stop = React.useCallback(() => {
    if (token.current) {
      token.current = "";
      void adapter?.stop().catch(() => {});
    }
    R(false);
    T(false);
  }, [adapter]);
  useFocusEffect(React.useCallback(() => stop, [stop]));
  const fingerprint = JSON.stringify(prescription);
  useEffect(() => stop, [fingerprint, stop]);
  if (!adapter?.supports(prescription)) return null;
  async function start() {
    if (!adapter || token.current) return;
    const id = randomUUID();
    token.current = id;
    R(true);
    C(0);
    try {
      await adapter.start(prescription, (e) => {
        if (token.current !== id) return;
        if (e.kind === "tracking") T(e.available);
        if (e.kind === "rep") C(e.count);
        if (e.kind === "cue") speak(e.phrase);
        if (e.kind === "complete") {
          update((s) =>
            logOnce(s, {
              id,
              kind: "exercise",
              label,
              at: new Date().toISOString(),
              reps: e.reps,
              formScore: e.formScore,
            }),
          );
          stop();
        }
      });
    } catch (e) {
      stop();
      throw e;
    }
  }
  return (
    <>
      {running && (
        <Copy>
          {w(tracking ? "reps" : "trackingLost")} · {count}
        </Copy>
      )}
      <Button
        label={w(running ? "stop" : "coached")}
        onPress={() => (running ? stop() : run(start))}
      />
    </>
  );
}
