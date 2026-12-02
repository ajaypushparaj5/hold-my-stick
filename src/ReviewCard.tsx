import React, { useState, useEffect } from "react";
import { Alert } from "react-native";
import { Button, Card, Copy, Field, useWords, run } from "./ui";
import { type Item } from "./domain";
import { speak } from "./voice";
import { Mic } from "./Mic";
import { intent } from "./intents";
import { config } from "./config";
export function description(i: Item) {
  return [i.label, i.dose, ...i.times, i.startDate, i.endDate, i.instruction]
    .filter(Boolean)
    .join(". ");
}
export function ReviewCard({
  draft,
  active,
  source,
  play,
  approve,
  dailyOption,
}: {
  draft: Item;
  active: Item[];
  source?: string;
  play?: () => void;
  dailyOption?: boolean;
  approve: (item: Item, target: string) => Promise<void>;
}) {
  const w = useWords(),
    [item, I] = useState(draft),
    [target, T] = useState(""),
    [editing, E] = useState(!!dailyOption),
    [verified, V] = useState(!draft.needsReview),
    [busy, B] = useState(false);
  function field(
    k: "label" | "instruction" | "dose" | "startDate" | "endDate",
  ) {
    return (
      <Field
        key={k}
        label={w(k)}
        value={item[k]}
        onChangeText={(v) => {
          V(false);
          I({ ...item, [k]: v });
        }}
      />
    );
  }
  const [times, Times] = useState(item.times.join(", "));
  const dayLabels = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(w("language") === "ഭാഷ" ? "ml-IN" : "en-IN", {
      weekday: "long",
    }).format(new Date(2023, 0, 1 + i)),
  );
  useEffect(() => {
    speak(description(draft));
  }, [draft.id]);
  async function confirm() {
    if (busy) return;
    if (!verified) {
      Alert.alert(w("flag"), w("verified"));
      return;
    }
    B(true);
    try {
      await approve({ ...item, needsReview: false }, target);
    } catch {
      Alert.alert(w("invalid"), w("refresh"));
    } finally {
      B(false);
    }
  }
  return (
    <Card>
      <Copy>
        {w(item.kind)} · {w(item.action === "stop" ? "remove" : item.action)}
      </Copy>
      <Copy>{description(item)}</Copy>
      {item.kind === "medicine" && (
        <Copy>
          {item.weekdays?.map((d) => dayLabels[d]).join(" · ") || w("flag")}
        </Copy>
      )}
      {source && (
        <>
          <Copy>{w("source")}</Copy>
          <Copy>{source}</Copy>
        </>
      )}
      {play && <Button label={w("play")} onPress={play} />}
      {draft.needsReview && !verified && <Copy>{w("flag")}</Copy>}
      <Button label={w("repeat")} onPress={() => speak(description(item))} />
      <Button label={w("edit")} onPress={() => E(!editing)} />
      {editing && (
        <>
          {field("label")}
          {field("instruction")}
          {item.kind === "medicine" && (
            <>
              {field("dose")}
              <Field
                label={w("times")}
                value={times}
                onChangeText={(v) => {
                  Times(v);
                  V(false);
                  I({
                    ...item,
                    times: v
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean),
                  });
                }}
              />
              {field("startDate")}
              {field("endDate")}
            </>
          )}
          {item.kind === "medicine" && dailyOption && (
            <Button
              label={(item.weekdays?.length === 7 ? "✓ " : "") + w("everyDay")}
              primary={item.weekdays?.length === 7}
              onPress={() => {
                I({ ...item, weekdays: [0, 1, 2, 3, 4, 5, 6] });
                V(false);
              }}
            />
          )}
          {item.kind === "medicine" &&
            dayLabels.map((name, d) => (
              <Button
                key={d}
                label={(item.weekdays?.includes(d) ? "✓ " : "") + name}
                primary={item.weekdays?.includes(d)}
                onPress={() => {
                  const days = new Set(item.weekdays);
                  if (days.has(d)) days.delete(d);
                  else days.add(d);
                  I({ ...item, weekdays: [...days].sort() });
                  V(false);
                }}
              />
            ))}
          {item.kind === "exercise" &&
            config.catalogue.map((c) => (
              <Button
                primary={item.catalogue === c}
                key={c}
                label={c}
                onPress={() => {
                  I({ ...item, catalogue: c });
                  V(false);
                }}
              />
            ))}
        </>
      )}
      {item.action !== "add" && (
        <>
          <Copy>{w("choose")}</Copy>
          {active
            .filter((a) => a.kind === item.kind)
            .map((a) => (
              <Button
                key={a.id}
                primary={target === a.id}
                label={description(a)}
                onPress={() => T(a.id)}
              />
            ))}
        </>
      )}
      {!verified && <Button label={w("verified")} onPress={() => V(true)} />}
      <Mic
        onFinal={(text) => {
          if (intent(text) === "yes") run(confirm);
          else if (intent(text) === "no") E(true);
          else speak(w("askAgain"));
        }}
      />
      <Button
        primary
        disabled={busy || !verified}
        label={w("confirm")}
        onPress={() => run(confirm)}
      />
    </Card>
  );
}
