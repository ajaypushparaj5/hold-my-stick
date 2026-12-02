module.exports = {
  name: "Hold My Stick",
  slug: "hold-my-stick",
  scheme: "holdmystick",
  android: {
    package: process.env.ANDROID_PACKAGE,
    permissions: ["RECORD_AUDIO", "CAMERA", "POST_NOTIFICATIONS"],
  },
  ios: {
    bundleIdentifier: process.env.IOS_BUNDLE_IDENTIFIER || "org.holdmystick.mobile",
    infoPlist: {
      NSMicrophoneUsageDescription:
        "Hold My Stick uses the microphone to record consented consultations and voice commands.",
    },
  },
  plugins: [
    "expo-router",
    "expo-dev-client",
    "./plugins/with-ios-scene",
    "expo-audio",
    ["expo-image-picker", {
      photosPermission: "Choose a prescription photo to add to your care plan.",
      cameraPermission: false,
      microphonePermission: false,
    }],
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
