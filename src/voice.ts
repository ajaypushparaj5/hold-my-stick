import { useEffect, useRef, useState } from "react";
import { Alert, AppState, Platform } from "react-native";
import { requireNativeModule } from "expo-modules-core";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { File } from "expo-file-system";
import * as Speech from "expo-speech";
import * as Haptics from "expo-haptics";
import { ExpoSpeechRecognitionModule as native } from "expo-speech-recognition";
import { key } from "./api";
import { config } from "./config";
import { current } from "./storage";
import { fixedPrompt, stopPrompt } from "./prompts";
import { translate } from "./strings";
let speakingTurn = 0;
let speaking = false;
const speakingListeners = new Set<(v: boolean) => void>();
const recognisers = new Map<string, Promise<boolean>>();
function useLocalRecognizer(language: string) {
  if (config.engine !== "auto")
    return Promise.resolve(config.engine === "native");
  // iOS reports supported locales as installed, even when a locale needs a server.
  if (Platform.OS === "ios" && language === "ml-IN" && config.endpoint)
    return Promise.resolve(false);
  let found = recognisers.get(language);
  if (!found) {
    found = (async () => {
      if (!native.supportsOnDeviceRecognition()) return false;
      const { installedLocales } = await native.getSupportedLocales({});
      return installedLocales.some(
        (locale) =>
          locale.toLowerCase().split(/[-_]/)[0] === language.split("-")[0],
      );
    })().catch(() => false);
    recognisers.set(language, found);
  }
  return found;
}
function speakingState(value: boolean) {
  speaking = value;
  speakingListeners.forEach((f) => f(value));
}
export function silence() {
  speakingTurn++;
  stopPrompt();
  speakingState(false);
  return Speech.stop();
}
interface Capture {
  addListener(
    event: "frame",
    fn: (e: { pcm: string }) => void,
  ): { remove: () => void };
  addListener(event: "failure", fn: () => void): { remove: () => void };
  start: (ms: number) => Promise<void>;
  stop: () => Promise<void>;
}
export function speak(text: string, done?: () => void) {
  const wait = silence(),
    turn = speakingTurn;
  function end() {
    if (turn === speakingTurn) {
      speakingState(false);
      done?.();
    }
  }
  void wait
    .then(() => {
      if (turn !== speakingTurn) return;
      speakingState(true);
      if (current().language === "ml" && fixedPrompt(text, end)) return;
      Speech.speak(text, {
        language: current().language === "ml" ? "ml-IN" : "en-IN",
        rate: config.rate,
        onDone: end,
        onStopped: end,
        onError: end,
      });
    })
    .catch(end);
}
export function useVoice(onFinal: (s: string) => void) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderCleanup = useRef<Promise<void>>(Promise.resolve());
  const [phase, setPhase] = useState<
    "idle" | "opening" | "listening" | "processing"
  >("idle");
  const [heard, setHeard] = useState("");
  const locale = current().language === "ml" ? "ml-IN" : "en-IN";
  useEffect(() => {
    void useLocalRecognizer(locale);
  }, [locale]);
  const [talking, setTalking] = useState(speaking);
  useEffect(() => {
    speakingListeners.add(setTalking);
    return () => {
      speakingListeners.delete(setTalking);
    };
  }, []);
  const session = useRef(0),
    cleanup = useRef<() => void>(() => {}),
    finish = useRef<() => void>(() => {}),
    consent = useRef(false);
  const callback = useRef(onFinal);
  callback.current = onFinal;
  function cancel() {
    session.current++;
    cleanup.current();
    cleanup.current = () => {};
    setPhase("idle");
  }
  useEffect(() => {
    cancel();
    setHeard("");
  }, [locale]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") cancel();
    });
    return () => {
      sub.remove();
      session.current++;
      cleanup.current();
    };
  }, []);
  async function start() {
    cancel();
    const turn = session.current;
    const ml = current().language === "ml",
      language = ml ? "ml-IN" : "en-IN";
    const alive = () =>
      turn === session.current && current().language === (ml ? "ml" : "en");
    function fail() {
      if (alive()) {
        cancel();
        setHeard(translate(ml ? "ml" : "en", "voiceFallback"));
      }
    }
    function result(text: string, final: boolean) {
      if (!alive()) return;
      setHeard(text);
      if (final) {
        if (!text.trim()) {
          cancel();
          const prompt = ml ? "വീണ്ടും പറയാമോ?" : "Please repeat that";
          setHeard(prompt);
          speak(prompt);
          return;
        }
        cancel();
        callback.current(text);
      }
    }
    setHeard("");
    setPhase("opening");
    try {
      await silence();
      void Haptics.selectionAsync();
      const local = await useLocalRecognizer(language);
      if (!alive()) return;
      if (local) {
        const permission = await native.requestPermissionsAsync();
        if (!alive()) return;
        if (!permission.granted) throw Error("permission");
        const subscriptions = [
          native.addListener("result", (e) =>
            result(e.results[0]?.transcript || "", e.isFinal),
          ),
          native.addListener("error", fail),
          native.addListener("end", () => {
            if (alive()) cancel();
          }),
          native.addListener("start", () => {
            if (alive()) setPhase("listening");
          }),
        ];
        cleanup.current = () => {
          subscriptions.forEach((s) => s.remove());
          native.abort();
        };
        finish.current = () => native.stop();
        native.start({
          lang: language,
          interimResults: true,
          requiresOnDeviceRecognition: true,
          continuous: false,
        });
      } else {
        if (!config.endpoint) throw Error("config");
        if (!consent.current) {
          const allowed = await new Promise<boolean>((resolve) =>
            Alert.alert(
              ml
                ? "ശബ്ദം കമ്പ്യൂട്ടറിലേക്ക് അയയ്ക്കട്ടെ?"
                : "Send command audio to your configured PC?",
              config.endpoint,
              [
                { text: ml ? "വേണ്ട" : "Cancel", onPress: () => resolve(false) },
                {
                  text: ml ? "അനുവദിക്കുക" : "Allow",
                  onPress: () => resolve(true),
                },
              ],
              { cancelable: true, onDismiss: () => resolve(false) },
            ),
          );
          if (!alive()) return;
          if (!allowed) {
            cancel();
            return;
          }
          consent.current = true;
        }
        const token = await key(),
          permission = await AudioModule.requestRecordingPermissionsAsync();
        if (!alive()) return;
        if (!permission.granted || !token) throw Error("setup");
        if (Platform.OS === "ios") {
          await recorderCleanup.current;
          if (!alive()) return;
          const controller = new AbortController();
          let timeout: ReturnType<typeof setTimeout> | undefined;
          let uploadTimeout: ReturnType<typeof setTimeout> | undefined;
          let stopped: Promise<string | null> | undefined;
          let uploading = false;
          const prepare = (async () => {
            await setAudioModeAsync({
              allowsRecording: true,
              playsInSilentMode: true,
            });
            if (!alive()) return false;
            await recorder.prepareToRecordAsync();
            return true;
          })();
          function stopClip() {
            stopped ??= (async () => {
              clearTimeout(timeout);
              try {
                if (!(await prepare)) return null;
                if (recorder.isRecording) await recorder.stop();
                return recorder.uri;
              } finally {
                await setAudioModeAsync({ allowsRecording: false }).catch(
                  () => {},
                );
              }
            })();
            return stopped;
          }
          cleanup.current = () => {
            controller.abort();
            clearTimeout(uploadTimeout);
            recorderCleanup.current = stopClip()
              .then((uri) => {
                if (uri) {
                  try {
                    new File(uri).delete();
                  } catch {}
                }
              })
              .catch(() => {});
          };
          finish.current = () => {
            if (uploading) return;
            uploading = true;
            void (async () => {
              setPhase("processing");
              const uri = await stopClip();
              if (!alive()) return;
              if (!uri) throw Error("audio");
              const form = new FormData();
              form.append("audio", {
                uri,
                name: "command.m4a",
                type: "audio/mp4",
              } as unknown as Blob);
              uploadTimeout = setTimeout(() => controller.abort(), 25000);
              const response = await fetch(
                config.endpoint + "/speech/clip?language=" + (ml ? "ml" : "en"),
                {
                  method: "POST",
                  headers: { Authorization: "Bearer " + token },
                  body: form,
                  signal: controller.signal,
                },
              );
              if (!response.ok) throw Error("speech");
              const { text } = await response.json();
              if (typeof text !== "string") throw Error("speech");
              result(text, true);
            })().catch(fail);
          };
          if (!(await prepare) || !alive()) return;
          recorder.record();
          setPhase("listening");
          timeout = setTimeout(() => finish.current(), 12000);
          return;
        }
        const pcm = requireNativeModule<Capture>("HoldPcm");
        const ws = new WebSocket(
          config.endpoint.replace(/^http/, "ws") + "/speech",
        );
        const frame = pcm.addListener("frame", (e) => {
          if (alive() && ws.readyState === WebSocket.OPEN)
            ws.send(JSON.stringify(e));
        });
        const error = pcm.addListener("failure", fail);
        cleanup.current = () => {
          frame.remove();
          error.remove();
          ws.onclose = null;
          ws.onerror = null;
          ws.close();
          void pcm.stop().catch(() => {});
        };
        finish.current = () => {
          void pcm.stop();
          ws.send(JSON.stringify({ done: true }));
        };
        ws.onopen = async () => {
          if (!alive()) return;
          try {
            ws.send(JSON.stringify({ key: token, language: ml ? "ml" : "en" }));
            await pcm.start(config.frameMs);
            if (alive()) setPhase("listening");
          } catch {
            fail();
          }
        };
        ws.onmessage = (e) => {
          try {
            const r = JSON.parse(e.data);
            result(r.text, r.final);
          } catch {
            fail();
          }
        };
        ws.onerror = fail;
        ws.onclose = fail;
      }
    } catch {
      fail();
    }
  }
  function toggle() {
    if (phase === "listening") {
      setPhase("processing");
      finish.current();
      return;
    }
    if (phase !== "idle") {
      cancel();
      return;
    }
    void start();
  }
  return {
    phase: phase === "idle" && talking ? ("speaking" as const) : phase,
    heard,
    toggle,
    cancel,
  };
}
