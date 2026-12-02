import { createAudioPlayer, type AudioPlayer } from "expo-audio";
const prompts: Record<string, number> = {
  രേഖപ്പെടുത്തി: require("../assets/audio/logged.wav"),
  "മരുന്നിന്റെ സമയം": require("../assets/audio/reminder.wav"),
  "വ്യായാമം പൂർത്തിയായി": require("../assets/audio/complete.wav"),
  "വീണ്ടും പറയാമോ?": require("../assets/audio/repeat.wav"),
};
let player: AudioPlayer | null = null;
export function stopPrompt() {
  if (player) {
    player.remove();
    player = null;
  }
}
export function fixedPrompt(text: string, onDone?: () => void) {
  stopPrompt();
  const source = prompts[text];
  if (!source) return false;
  const active = createAudioPlayer(source);
  player = active;
  active.addListener("playbackStatusUpdate", (s) => {
    if (s.didJustFinish && player === active) {
      stopPrompt();
      onDone?.();
    }
  });
  active.play();
  return true;
}
