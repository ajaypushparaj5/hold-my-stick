import React, { useState, useRef, useEffect } from "react";
import { router } from "expo-router";
import { useAudioPlayer } from "expo-audio";
import { useRecovery } from "../src/storage";
import { type Visit } from "../src/domain";
import { processConsultation } from "../src/consultation";
import { Alert } from "react-native";
import {
  Button,
  Card,
  Copy,
  Field,
  Heading,
  useWords,
  ask,
  run,
} from "../src/ui";
import {
  FeatureAction,
  FeatureGrid,
  FeatureHero,
  FeatureScreen,
  featureTheme,
} from "../src/FeatureScreen";
import { speak } from "../src/voice";
export function useExcerpt() {
  const player = useAudioPlayer(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return async (uri: string, start: number, end: number) => {
    clearTimeout(timer.current);
    player.pause();
    player.replace(uri);
    await player.seekTo(start);
    player.play();
    timer.current = setTimeout(
      () => player.pause(),
      Math.max(0, end - start) * 1000,
    );
  };
}
export default function Notes() {
  const s = useRecovery(),
    w = useWords(),
    [query, Q] = useState(""),
    [panel, setPanel] = useState<
      | "currentPlan"
      | "nextAppointment"
      | "medicalRecords"
      | "planChanges"
      | "recoveryReport"
      | null
    >(null),
    [open, O] = useState(""),
    [busy, B] = useState(""),
    lock = useRef(false),
    play = useExcerpt();
  async function processVisit(v: Visit) {
    if (lock.current || v.processed) return;
    lock.current = true;
    B(v.id);
    try {
      const result = await processConsultation(v, s.language);
      if (result.extractionFailed) Alert.alert(w("consultationRetry"));
      else if (result.count) {
        router.push({
          pathname: "/review",
          params: { record: v.id, origin: "consultation" },
        });
      } else Alert.alert(w("noConsultationItems"));
    } finally {
      lock.current = false;
      B("");
    }
  }
  const theme = featureTheme.notes;
  const planText = s.active
    .map((i) =>
      [i.label, i.dose, i.instruction, ...i.times].filter(Boolean).join(" "),
    )
    .join(". ");
  const schedule = s.active.filter((item) => item.kind === "followup");
  const observations = s.events.filter(
    (event) => event.kind === "taken" || event.kind === "exercise",
  );
  if (!panel)
    return (
      <FeatureScreen title={w("doctorInstructions")} read={w("recoveryPlan")}>
        <FeatureHero theme={theme} label="recoveryPlan" icon="▤">
          {!s.active.length && <Copy small>{w("noPlan")}</Copy>}
          <FeatureAction
            color={theme.accent}
            label={w("listenPlan")}
            onPress={() => {
              setPanel("currentPlan");
              speak(planText || w("noPlan"));
            }}
          />
        </FeatureHero>
        <FeatureGrid
          theme={theme}
          actions={[
            {
              label: "recordConsultation",
              icon: "♩",
              onPress: () => router.push("/record"),
            },
            {
              label: "uploadPrescription",
              icon: "▣",
              onPress: () => router.push("/prescription"),
            },
            {
              label: "nextAppointment",
              icon: "▦",
              onPress: () => setPanel("nextAppointment"),
            },
            {
              label: "medicalRecords",
              icon: "▱",
              onPress: () => setPanel("medicalRecords"),
            },
            {
              label: "planChanges",
              icon: "↔",
              onPress: () => setPanel("planChanges"),
            },
            {
              label: "recoveryReport",
              icon: "▤",
              onPress: () => setPanel("recoveryReport"),
            },
          ]}
        />
      </FeatureScreen>
    );
  return (
    <FeatureScreen
      title={w(panel)}
      read={panel === "currentPlan" ? planText || w("noPlan") : w(panel)}
      onBack={() => setPanel(null)}
    >
      {panel === "nextAppointment" && (
        <>
          {!schedule.length && <Copy>{w("appointmentTip")}</Copy>}
          {schedule.map((item) => (
            <Card key={item.id}>
              <Copy>{item.label}</Copy>
              <Copy>{item.instruction}</Copy>
              {!!(item.startDate || item.times.length) && (
                <Copy small>
                  {[item.startDate, ...item.times].filter(Boolean).join(" · ")}
                </Copy>
              )}
            </Card>
          ))}
        </>
      )}
      {panel === "recoveryReport" && (
        <>
          <Copy>{w("observations")}</Copy>
          {!observations.length && <Copy>{w("empty")}</Copy>}
          {[...observations].reverse().map((event) => (
            <Card key={event.id}>
              <Copy>{event.label}</Copy>
              <Copy small>
                {new Date(event.at).toLocaleString(
                  s.language === "ml" ? "ml-IN" : "en-IN",
                )}
              </Copy>
              <Copy>{event.kind === "taken" ? w("taken") : w("exercise")}</Copy>
              {event.reps !== undefined && (
                <Copy>
                  {w("reps")} · {event.reps}
                </Copy>
              )}
            </Card>
          ))}
        </>
      )}
      {panel === "currentPlan" && (
        <>
          {!s.active.length && <Copy>{w("noPlan")}</Copy>}
          {s.active.length > 0 && (
            <Button
              label={w("listenPlan")}
              onPress={() =>
                speak(
                  s.active
                    .map((i) =>
                      [i.label, i.dose, i.instruction, ...i.times]
                        .filter(Boolean)
                        .join(" "),
                    )
                    .join(". "),
                )
              }
            />
          )}
          {(
            [
              ["medicine", "medicine"],
              ["exercise", "exercise"],
              ["restriction", "restrictions"],
              ["followup", "followups"],
              ["warning", "warning"],
            ] as const
          ).map(([kind, title]) => {
            const items = s.active.filter((item) => item.kind === kind);
            if (!items.length) return null;
            return (
              <Card key={kind}>
                <Copy small>{w(title)}</Copy>
                {items.map((item) => (
                  <Copy key={item.id}>
                    {[
                      item.label,
                      item.dose,
                      item.times.join(", "),
                      item.instruction,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Copy>
                ))}
              </Card>
            );
          })}
        </>
      )}
      {panel === "medicalRecords" && (
        <>
          <Button
            primary
            label={w("record")}
            onPress={() => router.push("/record")}
          />
          {s.drafts.length > 0 && (
            <Button
              label={w("review")}
              onPress={() => router.push("/review")}
            />
          )}
          <Field label={w("search")} value={query} onChangeText={Q} />
          {!s.visits.length && !s.prescriptions?.length && (
            <Copy>{w("recordsTip")}</Copy>
          )}
          {s.prescriptions
            ?.filter((p) => p.text.toLowerCase().includes(query.toLowerCase()))
            .map((p) => (
              <Card key={p.id}>
                <Copy>
                  {w("uploadPrescription")} ·{" "}
                  {new Date(p.date).toLocaleDateString()}
                </Copy>
                <Button
                  label={w("view")}
                  onPress={() =>
                    router.push({
                      pathname: "/review",
                      params: { record: p.id, origin: "prescription" },
                    })
                  }
                />
              </Card>
            ))}
          {s.visits
            .filter(
              (v) =>
                !query ||
                v.segments.some((x) =>
                  x.text.toLowerCase().includes(query.toLowerCase()),
                ),
            )
            .map((v) => (
              <Card key={v.id}>
                <Copy>{new Date(v.date).toLocaleString()}</Copy>
                <Copy>{v.summary || w("saved")}</Copy>
                {!v.processed ? (
                  <Button
                    disabled={!!busy}
                    label={w(busy === v.id ? "processing" : "send")}
                    onPress={() =>
                      ask(w("sendConsent"), () => run(() => processVisit(v)))
                    }
                  />
                ) : (
                  v.summary && (
                    <Button
                      label={w("repeat")}
                      onPress={() => speak(v.summary)}
                    />
                  )
                )}
                {v.segments.length > 0 && (
                  <Button
                    label={w("source")}
                    onPress={() => O(open === v.id ? "" : v.id)}
                  />
                )}
                {(open === v.id || query) &&
                  v.segments
                    .filter((x) =>
                      x.text.toLowerCase().includes(query.toLowerCase()),
                    )
                    .map((x, i) => (
                      <React.Fragment key={i}>
                        <Copy>{x.text}</Copy>
                        <Button
                          label={w("play")}
                          onPress={() => run(() => play(v.uri, x.start, x.end))}
                        />
                      </React.Fragment>
                    ))}
              </Card>
            ))}
        </>
      )}
      {panel === "planChanges" && (
        <>
          {s.drafts.length > 0 && (
            <Button
              label={w("review")}
              onPress={() => router.push("/review")}
            />
          )}
          <Heading>{w("history")}</Heading>
          {!s.history.length && <Copy>{w("empty")}</Copy>}
          {[...s.history].reverse().map((h) => (
            <Card key={h.revision}>
              <Copy>
                {new Date(h.at).toLocaleString()} · {h.revision}
              </Copy>
              {h.active.map((i) => (
                <Copy key={i.id}>
                  {i.label} {i.dose} {i.times.join(", ")} {i.instruction}
                </Copy>
              ))}
            </Card>
          ))}
        </>
      )}
    </FeatureScreen>
  );
}
