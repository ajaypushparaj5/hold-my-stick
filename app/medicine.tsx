import React, { useState, useEffect } from "react";
import { Alert } from "react-native";
import { Screen, Button, Card, Copy, useWords } from "../src/ui";
import { update, useRecovery } from "../src/storage";
import { occurrences, dayKey, logOnce } from "../src/domain";
import { Mic } from "../src/Mic";
import { intent } from "../src/intents";
import { config } from "../src/config";
import { speak } from "../src/voice";
export default function Medicines() {
  const s = useRecovery(),
    w = useWords(),
    [offset, D] = useState(0),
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
  return (
    <Screen title={w("medicine")}>
      <Copy>{dayKey(date)}</Copy>
      <Mic
        onFinal={(text) => {
          if (intent(text) === "taken" && available.length === 1)
            take(available[0]);
          else speak(w("repeatDue"));
        }}
      />
      {rows.length === 0 && <Copy>{w("empty")}</Copy>}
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
              onPress={() => take(o)}
            />
          </Card>
        );
      })}
      <Button label={w("previous")} onPress={() => D(offset - 1)} />
      {offset < 0 && <Button label={w("next")} onPress={() => D(offset + 1)} />}
    </Screen>
  );
}
