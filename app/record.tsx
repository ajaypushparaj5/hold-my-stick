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
import { update, useRecovery } from "../src/storage";
import { type Visit } from "../src/domain";
import { processConsultation } from "../src/consultation";
export default function RecordVisit() {
  const w = useWords(),
    { language } = useRecovery(),
    rec = useAudioRecorder(RecordingPresets.HIGH_QUALITY),
    [recording, R] = useState(false),
    [processing, setProcessing] = useState(false),
    [saved, setSaved] = useState<Visit>(),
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
      const visit = {
        id,
        uri: file.uri,
        date: new Date().toISOString(),
        processed: false,
        summary: "",
        segments: [],
      };
      update((s) => ({
        ...s,
        visits: [visit, ...s.visits],
      }));
      setSaved(visit);
      R(false);
      await setAudioModeAsync({ allowsRecording: false });
    } finally {
      busy.current = false;
    }
  }
  async function process(visit: Visit) {
    if (busy.current) return;
    busy.current = true;
    setProcessing(true);
    try {
      const result = await processConsultation(visit, language);
      if (result.extractionFailed) {
        Alert.alert(w("consultationRetry"));
        return;
      }
      if (result.count) {
        router.replace({
          pathname: "/review",
          params: { record: visit.id, origin: "consultation" },
        });
      } else {
        Alert.alert(w("noConsultationItems"), "", [
          { text: w("exercise"), onPress: () => router.replace("/exercise") },
        ]);
      }
    } catch {
      Alert.alert(w("consultationRetry"));
    } finally {
      busy.current = false;
      setProcessing(false);
    }
  }
  return (
    <Screen title={w("record")}>
      <Copy>
        {w(saved ? "consultationSaved" : recording ? "listening" : "consent")}
      </Copy>
      {saved ? (
        <Button
          primary
          disabled={processing}
          label={w(processing ? "processing" : "processConsultation")}
          onPress={() => ask(w("sendConsent"), () => run(() => process(saved)))}
        />
      ) : (
        <Button
          primary
          label={w(recording ? "stop" : "record")}
          onPress={() =>
            recording ? run(stop) : ask(w("consent"), () => run(start))
          }
        />
      )}
    </Screen>
  );
}
