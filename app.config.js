module.exports = {
  name: "Hold My Stick",
  slug: "hold-my-stick",
  scheme: "holdmystick",
  android: {
    package: process.env.ANDROID_PACKAGE,
    permissions: ["RECORD_AUDIO", "CAMERA", "POST_NOTIFICATIONS"],
  },
  plugins: [
    "expo-router",
    "expo-dev-client",
    "expo-audio",
    "expo-font",
    "expo-sqlite",
    "expo-secure-store",
    "expo-speech-recognition",
    ["expo-notifications", { sounds: ["./assets/audio/reminder.wav"] }],
    [
      "expo-build-properties",
      {
        android: {
          usesCleartextTraffic: process.env.ALLOW_DEBUG_HTTP === "true",
        },
      },
    ],
  ],
};
