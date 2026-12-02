import React, { useState, useEffect } from "react";
import { randomUUID } from "expo-crypto";
import { Screen, Button, Card, Copy, useWords } from "../src/ui";
import { useRecovery, update } from "../src/storage";
import { logOnce } from "../src/domain";
import { speak } from "../src/voice";
import { TrackedExercise } from "../src/TrackedExercise";
import { exerciseReport } from "../src/api";
export default function Exercise() {
  const s = useRecovery(),
    w = useWords(),
    [session, S] = useState<{ id: string; item: string; start: number } | null>(
      null,
    ),
    [elapsed, E] = useState(0),
    [report, setReport] = useState<{ forElder: string; forClinician: string } | null>(null),
    [reporting, setReporting] = useState(false);
  useEffect(() => {
    if (!session) return;
    const timer = setInterval(
      () => E(Math.floor((Date.now() - session.start) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [session]);
  const exercises = s.active.filter((i) => i.kind === "exercise");
  return (
    <Screen title={w("exercise")}>
      <Copy>{w("manual")}</Copy>
      {s.active
        .filter((i) => i.kind === "restriction")
        .map((i) => (
          <Copy key={i.id}>
            {w("restriction")} · {i.instruction}
          </Copy>
        ))}
      {!exercises.length && <Copy>{w("noPlan")}</Copy>}
      {exercises.map((i) => (
        <Card key={i.id}>
          <Copy>{i.label}</Copy>
          <Copy>{i.instruction}</Copy>
          <Button label={w("repeat")} onPress={() => speak(i.instruction)} />
          {!session && (
            <TrackedExercise
              label={i.label}
              onComplete={(summary) => {
                setReporting(true);
                void exerciseReport({
                  language: s.language,
                  exercise: i.label,
                  instruction: i.instruction,
                  reps: summary.reps,
                  bestAngle: summary.bestAngle,
                  formScore: summary.formScore,
                  durationSeconds: summary.durationSeconds,
                  trackingLosses: summary.trackingLosses || 0,
                })
                  .then(setReport)
                  .catch(() => setReport(null))
                  .finally(() => setReporting(false));
              }}
              prescription={{
                catalogue: i.catalogue,
                instruction: i.instruction,
                sets: i.sets,
                reps: i.reps,
                holdSeconds: i.holdSeconds,
                maxRangeDegrees: i.maxRangeDegrees,
                restrictions: s.active
                  .filter((x) => x.kind === "restriction")
                  .map((x) => x.instruction),
              }}
            />
          )}
          {session?.item === i.id ? (
            <>
              <Copy>
                {elapsed} {w("clock")}
              </Copy>
              <Button
                primary
                label={w("finish")}
                onPress={() => {
                  update((v) =>
                    logOnce(v, {
                      id: session.id,
                      kind: "exercise",
                      label: i.label,
                      at: new Date().toISOString(),
                      seconds: Math.floor((Date.now() - session.start) / 1000),
                    }),
                  );
                  S(null);
                  speak(w("logged"));
                }}
              />
              <Button label={w("cancel")} onPress={() => S(null)} />
            </>
          ) : (
            <Button
              primary
              disabled={!!session}
              label={w("begin")}
              onPress={() => {
                E(0);
                S({ id: randomUUID(), item: i.id, start: Date.now() });
                speak(i.instruction);
              }}
            />
          )}
        </Card>
      ))}
      {reporting && <Copy>{w("processing")}</Copy>}
      {report && (
        <Card>
          <Copy>{report.forElder}</Copy>
          <Copy>{report.forClinician}</Copy>
        </Card>
      )}
    </Screen>
  );
}
