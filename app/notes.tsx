import React, { useState, useRef, useEffect } from "react";
import { router } from "expo-router";
import { useAudioPlayer } from "expo-audio";
import { File } from "expo-file-system";
import { useRecovery, update, current } from "../src/storage";
import { api } from "../src/api";
import { type Item, type Visit } from "../src/domain";
import {
  Screen,
  Button,
  Card,
  Copy,
  Field,
  useWords,
  ask,
  run,
} from "../src/ui";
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
    [open, O] = useState(""),
    [busy, B] = useState(""),
    lock = useRef(false),
    play = useExcerpt();
  async function processVisit(v: Visit) {
    if (lock.current || v.processed) return;
    lock.current = true;
    B(v.id);
    try {
      const body = new FormData();
      body.append("audio", {
        uri: v.uri,
        name: v.id + ".m4a",
        type: "audio/mp4",
      } as unknown as Blob);
      const data = await api("/visit?language=" + s.language, "POST", body);
      const items: Item[] = data.items.map((item: Item, index: number) => ({
        ...item,
        id: v.id + "/" + index,
        visit: v.id,
        quote: data.segments[item.source].text,
      }));
      update((st) =>
        st.visits.find((x) => x.id === v.id)?.processed
          ? st
          : {
              ...st,
              visits: st.visits.map((x) =>
                x.id === v.id
                  ? {
                      ...x,
                      summary: data.summary,
                      segments: data.segments,
                      processed: true,
                    }
                  : x,
              ),
              drafts: [...st.drafts, ...items],
            },
      );
      if (items.length) router.push("/review");
    } finally {
      lock.current = false;
      B("");
    }
  }
  return (
    <Screen title={w("notes")}>
      <Button
        primary
        label={w("record")}
        onPress={() => router.push("/record")}
      />
      {s.drafts.length > 0 && (
        <Button label={w("review")} onPress={() => router.push("/review")} />
      )}
      <Field label={w("search")} value={query} onChangeText={Q} />
      {s.visits.length === 0 && <Copy>{w("empty")}</Copy>}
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
              <>
                <Button label={w("repeat")} onPress={() => speak(v.summary)} />
                <Button
                  label={w("source")}
                  onPress={() => O(open === v.id ? "" : v.id)}
                />
              </>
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
      <Copy>{w("history")}</Copy>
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
    </Screen>
  );
}
