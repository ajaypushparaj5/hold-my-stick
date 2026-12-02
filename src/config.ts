export const config = {
  endpoint: (process.env.EXPO_PUBLIC_SERVICE_URL || "")
    .trim()
    .replace(/\/+$/, ""),
  engine: process.env.EXPO_PUBLIC_COMMAND_ENGINE,
  emergency: process.env.EXPO_PUBLIC_EMERGENCY_NUMBER?.trim(),
  catalogue: String(process.env.EXPO_PUBLIC_CATALOG_IDS || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean),
  horizon: Number(process.env.EXPO_PUBLIC_REMINDER_DAYS),
  late: Number(process.env.EXPO_PUBLIC_LATE_MINUTES),
  rate: Number(process.env.EXPO_PUBLIC_TTS_RATE),
  frameMs: Number(process.env.EXPO_PUBLIC_PCM_FRAME_MS),
  syncMs: Number(process.env.EXPO_PUBLIC_CAREGIVER_SYNC_MS),
};
