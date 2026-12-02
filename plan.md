# Hold My Stick implementation plan

Build the first demo around one complete journey. An elder records a consultation, hears the proposed plan in Malayalam, corrects an unclear instruction, and receives a reminder from the confirmed plan. **Test the voice interaction on a real phone first.** The rest of the app can use the same confirmed plan while the computer vision code stays on your other PC.

## 1. Use Expo on the phone and an existing PC for inference

| Area | Choice | Why |
|---|---|---|
| Mobile app | Expo, React Native, TypeScript and Expo Router | Use a local Android development build for the first demo. It supports native microphone streaming and leaves room for the existing vision module. |
| Malayalam interface | `i18next`, Noto Sans Malayalam through `expo-font`, and `expo-haptics` | Bundle Malayalam text and feedback from day one. Remember the user's language and navigation mode. |
| Speech input | Native streaming microphone capture for commands, `expo-audio` for consultation recordings | Commands need partial words immediately. Consultations need durable recordings, timestamps and replay. |
| Backend | Python, FastAPI, WebSocket for live audio and HTTP for consultation jobs | One service on the existing PC can run both workloads. Give live commands priority. |
| Recognition and extraction | Benchmark multilingual `faster-whisper` with CPU INT8 first. Trial a local Malayalam-capable instruct model through `llama.cpp`, with Pydantic validation. | Uses existing hardware without a per-minute speech bill. Select model sizes after measuring the PC. |
| Spoken output | Bundled Malayalam recordings for common prompts and exercise cues, `expo-speech` for variable text | Frequent replies play immediately. Check Malayalam voice availability and pronunciation during onboarding. |
| Storage and reminders | `expo-sqlite`, app-private audio files, `expo-notifications` and `Linking` | The confirmed plan, medicine schedule, doctor notes and call shortcut remain accessible when the PC is offline. |

**Demo assumption:** an Android phone and an existing PC share Wi-Fi. The local demo needs no paid API or hosted service. Caregiver access from another city requires a reachable, authenticated backend and is a later deployment milestone.

## 2. Prove that Malayalam voice feels fast

Build a single Circle screen before the consultation pipeline. Test “Hold My Stick” end to end. The elder should know immediately that the phone is listening, see words appear while speaking and hear an acknowledgement promptly after finishing.

| Interaction | Initial performance target on the demo setup |
|---|---|
| Tap to visible and haptic listening feedback | p95 under 100 ms |
| Speech onset to first visible Malayalam words | p95 under 800 ms |
| End of a common command to audible acknowledgement | p95 under 1.2 seconds |

These are acceptance targets. Measure cold start, warm use and use while a consultation is being processed.

- Keep the recogniser warm. Start capture on tap and stream small audio frames immediately. For Whisper, use overlapping decoding windows and update the provisional words on screen. Only the final utterance can confirm an item or trigger an action.
- Handle frequent commands such as “കഴിച്ചു” locally using Malayalam phrasing variants and the current screen. Play a cached acknowledgement. This keeps an LLM call out of the common command path.
- Test pauses with older speakers. Give the elder time to finish and provide a large **Done** control. Tapping the circle during a reply should stop playback and start listening. Discard results from cancelled turns.
- Compare the baseline with a Malayalam-capable Indic model and the phone’s native `ml-IN` recogniser where available. Use the same 20 or more mock visits plus a command set covering dialects, soft voices, clinic noise and Malayalam mixed with English medical terms. Score wrong actions, premature cutoffs, drug names, doses and units alongside overall word error rate. Choose the command and consultation recognisers independently.

## 3. Build both navigation modes around one reviewed plan

Start with a hand-reviewed fixture so the interface can be tested before automated extraction is ready.

- **Circle mode:** one large tap-to-speak control, the words the app heard, and clear listening, processing and speaking states. Use text, sound or haptics alongside colour.
- **Button mode:** four large entries for വ്യായാമം, മരുന്ന്, സഹായി and ഡോക്ടറുടെ കുറിപ്പ്. Keep സഹായം വിളിക്കുക easy to reach. Remember the mode and allow switching from Home.
- **Accessibility check:** use touch targets of about 72 logical units, scalable text starting at 24, high contrast and one main action per screen. Test Malayalam conjuncts, TalkBack, large system text, repeat, cancel and microphone denial on the actual phone. Observe older Malayalam speakers completing a task in each mode without coaching.

## 4. Turn a consultation into an active plan

1. **Record and transcribe.** Ask for consent before each recording and remind the elder to ask the doctor. Save locally first. Obtain consent before sending audio to the PC. Show progress and let interrupted processing retry without creating a second visit.
2. **Extract a draft.** Capture medicines, exercises, restrictions, warnings and follow-ups in a strict schema. Link every item to its exact transcript sentence and audio timestamps. Preserve verified Latin drug names, explicit units and the doctor's wording. Leave missing values empty.
3. **Review aloud.** Show one large Malayalam card at a time with voice and tap controls for **ശരി / തിരുത്തുക**. Let the elder replay the source. If a medicine name, dose, timing or exercise is unclear, keep it pending until checked against the prescription or doctor.
4. **Activate and update.** Only confirmed instructions can generate reminders or coaching. Later visits propose additions, changes and explicit stops. A medicine omitted from a later conversation stays on its existing schedule until a stop is confirmed. Preserve plan history.

**Acceptance test:** deliberately omit a dose from the mock consultation. The app must flag it, replay the relevant sentence and create no reminder for that item until resolved.

## 5. Connect the recovery features

| Feature | Implementation and completion check |
|---|---|
| Medicines | Schedule Malayalam local notifications from confirmed instructions. Give every scheduled dose a unique ID so a repeated tap or “കഴിച്ചു” logs it once. Track taken, late and unacknowledged doses. Test changed prescriptions, stop dates, restarts and notification sound with the app closed. |
| Doctor Notes | Keep the full searchable Malayalam transcript, summary, source playback and plan history. A question about walking should open or read the doctor's relevant instruction. |
| Voice helper | Ground answers in the confirmed plan and linked notes. Use reviewed Malayalam escalation phrases and test colloquial symptom descriptions. A credible warning opens spoken guidance and call controls and records a caregiver event. The helper has read-only plan access. |
| Caregiver | Start with a same-phone Malayalam/English view. Then add opt-in pairing, authenticated remote review and updates for adherence, sessions and flagged events. Reject stale approvals after a plan changes. Share full audio only with separate permission. |
| Exercise | Show the prescribed activity, sets, reps, hold time and restrictions now. Offer a manual timer and self-reported completion. Leave the form score empty for manual sessions. |

## 6. Plug in the existing computer vision module later

Define a small interface now. The exercise screen sends the catalogue exercise ID, prescribed targets and movement limits. The adapter returns tracking status, valid reps, Malayalam cue IDs and a session summary. Use labelled simulated events to develop the screen.

When the code arrives, check its runtime, supported exercises and output format. Connect **one exercise** end to end, compare the rep count with manual observation, check cue timing, and pause coaching when tracking is lost. Only enable coaching for exercises whose prescribed restrictions the adapter can enforce. Keep video storage off by default.

## 7. Verify the demo

Run a five-minute Malayalam scenario with two medicines, two exercises, one warning and one deliberately vague instruction. Correct the vague item, confirm by voice, acknowledge a reminder, complete an exercise, report the warning and switch to Button mode. Repeat the medicine and notes steps with the PC disconnected.

Record the phone and PC specifications, measured speech latency, command accuracy, extraction errors and points where elders needed assistance. With the first runnable contribution, document the actual entry points, prerequisites, install, start, build and test commands in the repository and verify them from a clean checkout.
