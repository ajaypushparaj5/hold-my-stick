import React, { useState, useRef } from "react";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { usePreventRemove } from "@react-navigation/native";
import { Alert } from "react-native";
import { Screen, Button, Copy, useWords, run, ask } from "../src/ui";
import { update } from "../src/storage";
export default function RecordVisit() {
  const w = useWords(),
    rec = useAudioRecorder(RecordingPresets.HIGH_QUALITY),
    [recording, R] = useState(false),
    busy = useRef(false);
  usePreventRemove(recording, () => Alert.alert(w("stop")));
  async function start() {
    if (busy.current) return;
    busy.current = true;
    try {
      if (!(await AudioModule.requestRecordingPermissionsAsync()).granted)
        throw Error("permission");
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await rec.prepareToRecordAsync();
      rec.record();
      R(true);
    } finally {
      busy.current = false;
    }
  }
  async function stop() {
    if (busy.current) return;
    busy.current = true;
    try {
      if (rec.isRecording) await rec.stop();
      if (!rec.uri) throw Error("audio");
      const id = randomUUID(),
        file = new File(Paths.document, id + ".m4a");
      new File(rec.uri).copy(file);
      update((s) => ({
        ...s,
        visits: [
          {
            id,
            uri: file.uri,
            date: new Date().toISOString(),
            processed: false,
            summary: "",
            segments: [],
          },
          ...s.visits,
        ],
      }));
      R(false);
      await setAudioModeAsync({ allowsRecording: false });
      setTimeout(() => router.replace("/notes"), 0);
    } finally {
      busy.current = false;
    }
  }
  return (
    <Screen title={w("record")}>
      <Copy>{w(recording ? "listening" : "consent")}</Copy>
      <Button
        primary
        label={w(recording ? "stop" : "record")}
        onPress={() =>
          recording ? run(stop) : ask(w("consent"), () => run(start))
        }
      />
    </Screen>
  );
}
