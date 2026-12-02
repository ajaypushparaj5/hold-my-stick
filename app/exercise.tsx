import React, { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  FeatureAction,
  FeatureHero,
  FeatureScreen,
  featureTheme,
} from "../src/FeatureScreen";
import { api } from "../src/api";
import { Card, Copy, useWords } from "../src/ui";
import { useRecovery } from "../src/storage";

export default function Exercise() {
  const w = useWords();
  const exercises = useRecovery().active.filter(
    (item) => item.kind === "exercise",
  );
  const theme = featureTheme.exercise;
  const [status, setStatus] = useState<"opening" | "opened" | "failed">(
    "opening",
  );
  const requested = useRef(false);

  const launch = useCallback(async () => {
    setStatus("opening");
    try {
      await api("/exercise/launch", "POST");
      setStatus("opened");
    } catch {
      setStatus("failed");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (requested.current) return;
      requested.current = true;
      void launch();
    }, [launch]),
  );

  return (
    <FeatureScreen title={w("exercise")} read={w("desktopExerciseDescription")}>
      <Card>
        <Copy>{w("recoveryPlan")}</Copy>
        {!exercises.length && <Copy small>{w("noPlan")}</Copy>}
        {exercises.map((item) => (
          <React.Fragment key={item.id}>
            <Copy>{item.label}</Copy>
            <Copy small>{item.instruction}</Copy>
          </React.Fragment>
        ))}
      </Card>
      <FeatureHero theme={theme} label="desktopExercise" icon="↗">
        <Copy small>{w("desktopExerciseDescription")}</Copy>
        <Copy>
          {w(
            status === "opening"
              ? "opening"
              : status === "opened"
                ? "desktopExerciseOpened"
                : "desktopExerciseFailed",
          )}
        </Copy>
        {status === "failed" && (
          <FeatureAction
            label={w("desktopExerciseRetry")}
            color={theme.accent}
            onPress={() => void launch()}
          />
        )}
      </FeatureHero>
    </FeatureScreen>
  );
}
