import React, { useState, useEffect } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Button, Card, Copy, ask, run, useWords } from "../src/ui";
import {
  FeatureAction,
  FeatureGrid,
  FeatureHero,
  FeatureScreen,
  featureTheme,
} from "../src/FeatureScreen";
import { current, update, useRecovery } from "../src/storage";
import { occurrences, dayKey, logOnce } from "../src/domain";
import { Mic } from "../src/Mic";
import { intent } from "../src/intents";
import { config } from "../src/config";
import { speak } from "../src/voice";
import { permission, reconcile } from "../src/reminders";
export default function Medicines() {
  const { view } = useLocalSearchParams<{ view?: string }>();
  const s = useRecovery(),
    w = useWords(),
    [offset, D] = useState(0),
    [panel, setPanel] = useState<
      | "medicineSchedule"
      | "identifyMedicine"
      | "medicineHistory"
      | "medicineInstructions"
      | null
    >(view === "schedule" ? "medicineSchedule" : null),
    [now, N] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => N(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  const date = new Date(now);
  date.setDate(date.getDate() + offset);
  // Past dates use the last plan active that day; logged doses also survive later changes.
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  const historical = s.history.filter((h) => new Date(h.at) <= end).at(-1);
  const rows = occurrences(
    offset < 0 ? historical?.active || [] : s.active,
    date,
  );
  function take(o: (typeof rows)[number]) {
    update((v) =>
      logOnce(v, {
        id: o.id,
        kind: "taken",
        label: o.item.label,
        at: new Date().toISOString(),
        scheduled: o.at.toISOString(),
      }),
    );
    speak(w("logged"));
  }
  const available = rows.filter(
    (o) => o.at <= now && !s.events.some((e) => e.id === o.id),
  );
  const next =
    offset === 0
      ? rows.find(
          (o) => o.at >= now && !s.events.some((event) => event.id === o.id),
        )
      : undefined;
  function confirmTake(o: (typeof rows)[number]) {
    const { revision, language } = current();
    ask([w("confirmIntake"), o.item.label, o.time].join("\n"), () => {
      const latest = current();
      if (latest.revision !== revision || latest.language !== language) {
        Alert.alert(w("refresh"));
        return;
      }
      if (!latest.events.some((event) => event.id === o.id)) take(o);
    });
  }
  const theme = featureTheme.medicine;
  const due = offset === 0 ? available[0] : undefined;
  const currentMedicine = due ?? next;
  const confirmed = s.active.filter((item) => item.kind === "medicine");
  function remindLater(o: (typeof rows)[number]) {
    const revision = current().revision;
    ask([w("remindLater"), o.item.label, o.time].join("\n"), () =>
      run(async () => {
        if (!(await permission())) {
          Alert.alert(w("notificationDenied"));
          return;
        }
        const state = current();
        const now = new Date();
        if (
          state.revision !== revision ||
          config.horizon < 1 ||
          !occurrences(state.active, now).some((row) => row.id === o.id) ||
          state.events.some((event) => event.id === o.id)
        ) {
          Alert.alert(w("refresh"));
          return;
        }
        update((v) => ({
          ...v,
          reminderSnoozes: {
            ...Object.fromEntries(
              Object.entries(v.reminderSnoozes ?? {}).filter(
                ([, reminder]) =>
                  reminder.at > +now && reminder.revision === revision,
              ),
            ),
            [o.id]: { at: +now + 15 * 60000, revision },
          },
        }));
        await reconcile();
        Alert.alert(w("snoozed"));
      }),
    );
  }
  function closePanel() {
    D(0);
    setPanel(null);
  }
  if (!panel)
    return (
      <FeatureScreen
        title={w("medicineCategory")}
        read={
          currentMedicine
            ? [
                w("currentMedicine"),
                currentMedicine.item.label,
                currentMedicine.time,
              ].join(". ")
            : w("noDueMedicine")
        }
      >
        <FeatureHero theme={theme} label="currentMedicine" icon="◇">
          {currentMedicine ? (
            <Card>
              <Copy>{currentMedicine.item.label}</Copy>
              <Copy small>
                {currentMedicine.time} · {currentMedicine.item.dose}
              </Copy>
            </Card>
          ) : (
            <Copy small>{w("noDueMedicine")}</Copy>
          )}
          <FeatureAction
            color={theme.accent}
            label={w("taken")}
            disabled={!due}
            onPress={() => due && confirmTake(due)}
          />
          <FeatureAction
            color={theme.accent}
            label={w("remindLater")}
            outline
            disabled={!due}
            onPress={() => due && remindLater(due)}
          />
        </FeatureHero>
        <FeatureGrid
          theme={theme}
          actions={[
            {
              label: "medicineSchedule",
              icon: "◷",
              onPress: () => setPanel("medicineSchedule"),
            },
            {
              label: "identifyMedicine",
              icon: "▣",
              onPress: () => setPanel("identifyMedicine"),
            },
            {
              label: "medicineHistory",
              icon: "↺",
              onPress: () => setPanel("medicineHistory"),
            },
            {
              label: "medicineInstructions",
              icon: "◖))",
              onPress: () => setPanel("medicineInstructions"),
            },
          ]}
        />
      </FeatureScreen>
    );
  if (panel !== "medicineSchedule")
    return (
      <FeatureScreen title={w(panel)} read={w(panel)} onBack={closePanel}>
        {panel === "identifyMedicine" && <Copy>{w("identifyNotice")}</Copy>}
        {panel === "medicineHistory" ? (
          <>
            {!s.events.some((event) => event.kind === "taken") && (
              <Copy>{w("empty")}</Copy>
            )}
            {s.events
              .filter((event) => event.kind === "taken")
              .reverse()
              .map((event) => (
                <Card key={event.id}>
                  <Copy>{event.label}</Copy>
                  <Copy small>
                    {new Date(event.at).toLocaleString(
                      s.language === "ml" ? "ml-IN" : "en-IN",
                    )}
                  </Copy>
                </Card>
              ))}
          </>
        ) : (
          <>
            {!confirmed.length && <Copy>{w("noPlan")}</Copy>}
            {confirmed.map((item) => (
              <Card key={item.id}>
                <Copy>{item.label}</Copy>
                <Copy>{item.dose}</Copy>
                <Copy small>{item.instruction}</Copy>
                <Button
                  label={w("repeat")}
                  onPress={() =>
                    speak([item.label, item.dose, item.instruction].join(". "))
                  }
                />
              </Card>
            ))}
          </>
        )}
      </FeatureScreen>
    );
  return (
    <FeatureScreen
      title={w("medicineSchedule")}
      read={w("medicineSchedule")}
      onBack={closePanel}
    >
      <Copy>{dayKey(date)}</Copy>
      {next && (
        <Card>
          <Copy small>{w("nextMedicine")}</Copy>
          <Copy>
            {next.time} · {next.item.label}
          </Copy>
        </Card>
      )}
      <Mic
        onFinal={(text) => {
          if (intent(text) === "taken" && available.length === 1)
            confirmTake(available[0]);
          else speak(w("repeatDue"));
        }}
      />
      {rows.length === 0 && <Copy>{w("empty")}</Copy>}
      {rows.length === 0 && !confirmed.length && (
        <Card>
          <Copy>{w("sampleSchedule")}</Copy>
          <Copy>08:00 · {w("sampleMedicineA")}</Copy>
          <Copy>19:00 · {w("sampleMedicineB")}</Copy>
        </Card>
      )}
      {rows.map((o) => {
        const event = s.events.find((e) => e.id === o.id),
          late =
            +(event ? new Date(event.at) : now) - +o.at > config.late * 60000;
        return (
          <Card key={o.id}>
            <Copy>
              {o.time} · {o.item.label}
            </Copy>
            <Copy>
              {o.item.dose} · {o.item.instruction}
            </Copy>
            <Copy>
              {event
                ? w("logged")
                : offset < 0
                  ? w("unacknowledged")
                  : w("due")}
              {late ? " · " + w("late") : ""}
            </Copy>
            <Button
              disabled={!!event || o.at > now}
              primary
              label={w("taken")}
              onPress={() => confirmTake(o)}
            />
          </Card>
        );
      })}
      <Button label={w("previous")} onPress={() => D(offset - 1)} />
      <Button label={w("next")} onPress={() => D(offset + 1)} />
    </FeatureScreen>
  );
}
