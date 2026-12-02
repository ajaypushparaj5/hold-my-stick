# Hold My Stick

A Malayalam-first Android recovery companion built with Expo. The phone records a consultation, keeps the audio and searchable notes locally, and asks the elder to review source-linked instructions before activating them. A local PC handles optional speech recognition and plan extraction. Circle and Button modes share the same SQLite plan.

## First run

Use Node 24 LTS with npm, Python 3.12 and uv. A native Android development build also needs JDK 17, Android Studio with the SDK for Expo SDK 54 (Android 36), platform tools, and a USB-debuggable phone or emulator. Run commands from the repository root.

```sh
npm ci
uv venv .venv
uv pip install -r backend/requirements.txt
# On a fresh checkout only
cp -n .env.example .env
```

Edit the existing root `.env`. Public settings are compiled into the phone app. Service credentials stay on the PC. The elder enters the PC access key once in Settings, where the app saves it in Android secure storage.

| Setting | Value to supply |
| --- | --- |
| EXPO_PUBLIC_SERVICE_URL | Base URL reachable from the phone. For a mock visit on trusted Wi-Fi use the PC's LAN address and SERVER_PORT. The phone's localhost points to the phone. |
| SERVER_HOST, SERVER_PORT | The default binds to PC loopback. Choose the PC's LAN interface for the phone demo. Keep the service private. Use TLS for real consultations and remote caregiver access. |
| ELDER_ACCESS_KEY | A unique, high-entropy secret for this household. Leave blank to disable authenticated access until setup. |
| COMMAND_MODEL, VISIT_MODEL | Local CTranslate2 multilingual Whisper model directories or faster-whisper model names. For an initial CPU trial try `base` for commands and `small` for visits. First use of a model name downloads weights. Avoid English-only weights for Malayalam. |
| LLAMA_CHAT_URL, LLAMA_MODEL, LLAMA_API_KEY | Your local llama.cpp server's full OpenAI-compatible chat completions endpoint, model alias and optional server key. Use a Malayalam-capable instruct GGUF with structured JSON support. Start that server with its model loaded before processing a visit. |
| EXPO_PUBLIC_CATALOG_IDS | Comma-separated IDs of the exercises you support. Unknown catalogue entries stay in review. |
| EXPO_PUBLIC_EMERGENCY_NUMBER | Set the appropriate dialler number for the deployment. The family's own number is entered on the phone. |
| EXPO_PUBLIC_COMMAND_ENGINE | `auto` checks for an installed on-device voice recogniser for the selected language and otherwise uses the PC after consent. Use `stream` or `native` to benchmark each path independently. |
| EXPO_PUBLIC_VISION_MODULE | Optional override for the native module name. The integrated Android MediaPipe module is `HoldVision`; leave this blank to use it in a development build, or set an unknown name to force manual mode. |

Other tunable values, including the reminder horizon, speech rate, recogniser silence interval and CPU threads, are in the same file. Restart the server and Metro after editing settings. Rebuild the Android client for native module, notification sound or manifest changes.

```sh
# Terminal 1
.venv/bin/python -m backend.run
# Terminal 2, first build with the phone connected
npm run android
# Later runs using the installed development client
npm start
```

In Settings choose Malayalam or English, choose Circle or Buttons, add the family number, enter the PC key, test the installed voice and allow notifications. A microphone prompt appears on first use. Every consultation requires recording consent and a separate action to send it to the configured PC. Command audio streams to the PC only after the voice consent prompt. The core app starts with an empty plan.

## Demo on the phone

1. From Doctor Notes, record a consented mock consultation with two medicines, two catalogue exercises and one warning. Include explicit doses, weekdays, times and a deliberate ambiguity. Stop, open the saved visit and choose transcription. A failed request can be retried on the same visit.
2. Open Review. Listen to each Malayalam card, check the source excerpt, correct the ambiguous field and confirm. An explicit change or stop requires selecting the old instruction. A new visit can extend the plan without removing an existing medicine.
3. Open Medicines and acknowledge one due occurrence. Repeating the action should produce one event. Check a near-future notification with the screen locked, and test the schedule and notes with the PC disconnected. Android notification settings and sound volume apply. The app replenishes its configurable scheduling horizon when opened.
4. Complete one self-reported exercise, report the scripted warning in Helper and open the call control. Switch the home mode and check the same plan. Confirm the user's own clinician reviews the safety messages before pilot use.
5. To share, choose Share with caregiver. Enter the one-use code on the second device pointing to the same backend. The elder's app syncs while open. The caregiver can submit a corrected item against the published revision. Reopen the elder app to apply it, then refresh the caregiver view. Stop sharing revokes the credential and clears the server snapshot. The service represents one household per instance. Snapshots contain instructions, source sentences and progress. Full visit recordings stay on the elder phone.

## Checks and build outputs

```sh
npm run check
.venv/bin/python -m pytest -q backend
npm run bundle
```

The first command type-checks screens and runs domain tests. Python tests exercise the FastAPI routes with test recognisers. The Android JavaScript and assets export to `dist/`. The native debug APK from `npm run android` is under `android/app/build/outputs/apk/debug/`. Exporting the bundle and building the native APK are separate checks.

For speech evaluation use at least 20 consented mock visits plus commands across speakers and noise conditions. Keep these recordings outside version control. Use a JSON reference array with one object per utterance, for example `{"id":"c01","audio":"c01.wav","language":"ml","text":"കഴിച്ചു","intent":"taken"}`. Add `fields` for exact medicine, dose and unit comparisons. Run each engine against the same references.

```sh
.venv/bin/python -m scripts.recognise references.json predictions.json
.venv/bin/python scripts/benchmark.py references.json predictions.json
```

The local recogniser produces transcripts and file-decode timings. For native or Indic comparisons import predictions keyed by utterance ID with `text`, optional `intent`, `fields` and `latency_ms`. Fill those fields from observed results. On the target phone measure tap-to-listening, speech-onset-to-first-words and end-of-speech-to-audible-response in both cold and warm trials, including while a visit processes. The p95 targets are 100 ms, 800 ms and 1.2 seconds respectively. Record wrong actions, premature cutoffs and tasks where elders needed assistance. File-decode time alone cannot establish phone responsiveness.

## Source layout

- `app/_layout.tsx` initializes the app. `app/index.tsx` provides Home. Other files in `app/` implement onboarding, consultations, review, notes, medicines, exercises, the helper and caregivers.
- `src/domain.ts` contains plan transitions and dose occurrences. `src/storage.ts` persists them. `src/strings.ts` contains both languages.
- `modules/pcm/android/` streams microphone frames. `src/voice.ts` manages turns and cancellation. `assets/audio/` contains bundled Malayalam cues generated by `scripts/render_prompts.py` using libespeak-ng.
- `backend/run.py` starts FastAPI. `backend/inference.py` owns speech and structured extraction. `backend/service.py` handles streaming, visits and caregiver access.
- `src/vision.ts` connects the `HoldVision` Android module through the existing adapter. The module uses the official MediaPipe Pose Landmarker task, reports tracking, joint-angle metrics, repetitions and a session summary, and leaves manual timed sessions available when native vision is unavailable. Exercise reports go through the existing local model endpoint and never upload camera frames.
- `tests/` and `backend/test_service.py` contain automated checks. The consultation brief and acceptance targets are in `hold-my-stick.md` and `plan.md`.
