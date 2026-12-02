# Hold My Stick (ഹോൾഡ് മൈ സ്റ്റിക്ക്)

A mobile companion app for elderly people in the **post-recovery phase after physiotherapy-related issues** (post-surgery, fractures, stroke rehab, joint replacement, falls).

**Core idea:** the doctor's consultation is the single source of truth. The elder records the visit, and the app turns what the doctor said into the complete recovery plan: medicines, exercises, warnings and follow-ups. Reminders, exercise coaching, the voice helper and the caregiver view all run from that plan.

**Language:** the app is **Malayalam-first**. Every voice interaction (commands, replies, read-back, exercise feedback, reminders) and every screen works in Malayalam by default. English is a fallback option, not the baseline.

Built with **Expo (React Native)** so it can be demoed on a real phone.

---

## 1. Problem

After discharge, recovery depends on what the elder does alone at home:

- Doctor's instructions are heard once, in a stressful moment, and then forgotten or misremembered.
- Writing the plan into an app is a job the elder can't do and the family often doesn't do.
- Exercises are done wrongly or skipped, and nobody is watching.
- Medicines are forgotten or doubled.
- Small discomforts either cause needless panic or get ignored until they become serious.
- Most health apps assume the user can read small English text, navigate menus and type. Many elders in Kerala are most comfortable speaking Malayalam, and few apps handle it well.

## 2. Target users

- **Primary:** Malayalam-speaking elderly people recovering at home from physio-related conditions.
- **Secondary:** a family caregiver who wants to know the plan is being followed (may be in another city or country).

The app is **exclusively** for the recovery phase. It is not a general health or social app.

---

## 3. Malayalam-first voice

Voice is the main way to use the app, so Malayalam support has to be designed in from the start, not added later.

### 3.1 What "Malayalam-first" means
- **Input:** speech recognition set to Malayalam (`ml-IN`) by default.
- **Output:** all spoken replies, reminders, read-backs and exercise feedback are in Malayalam.
- **UI text:** all labels, buttons and messages are in Malayalam script, with an English toggle for caregivers.
- **Spoken language is code-mixed.** Doctors and patients mix Malayalam with English words ("tablet", "knee replacement", drug names, "twice a day"). The speech pipeline must handle this as normal, not as an error.
- **Drug names stay in their original (Latin) form** in the plan data, and are spoken back in a clear, Malayalam-friendly pronunciation. The read-back also shows the name in text so a caregiver can check it against the prescription slip.

### 3.2 Example commands (Circle mode)

| Intent | Example Malayalam phrase |
|---|---|
| Start exercise | വ്യായാമം തുടങ്ങാം |
| Medicine check | ഇന്നത്തെ മരുന്ന് കഴിച്ചോ? |
| Report discomfort | എന്റെ കാൽമുട്ടിന് വേദനയുണ്ട് |
| Record the doctor | ഡോക്ടർ പറയുന്നത് റെക്കോർഡ് ചെയ്യൂ |
| Read the plan | എന്റെ പ്ലാൻ വായിക്കൂ |
| Call family | മകനെ വിളിക്കൂ |
| Confirm / reject | ശരിയാണ് / അല്ല |

The command layer should match **intent**, not exact phrases, because elders will say the same thing in many ways and in different dialects (Malabar, Kochi, Travancore and so on).

### 3.3 Technical choices to evaluate
Malayalam is a lower-resource language, so quality varies a lot between providers. **Benchmark several options on real recordings before committing.**

| Component | Options to compare | Notes |
|---|---|---|
| Speech to text | Google Cloud Speech-to-Text (`ml-IN`), Azure Speech (`ml-IN`), Whisper large-v3, AI4Bharat Indic models, Bhashini | Test on elderly voices, clinic noise and code-mixed speech |
| Text to speech | Azure neural Malayalam voices, Google Cloud TTS (Malayalam), the device's own Malayalam voice via `expo-speech` | Device voices depend on the phone having the voice installed, so check this first. A cloud voice is more consistent |
| Language understanding | An LLM with Malayalam support through the backend | Used for intent, extraction and the helper |
| Font | Noto Sans Malayalam loaded with `expo-font` | Test large sizes. Malayalam conjuncts must render correctly |

### 3.4 Malayalam-specific risks
- **Transcription errors on drug names, doses and numbers.** These are the highest-risk errors, which is why the confirmation step exists (section 4.3).
- **Dialect and accent variety** among elderly speakers.
- **Mixed-language sentences** that confuse a single-language recogniser.
- **Colloquial speech** that differs from the formal Malayalam in training data.
- **Symptom words** the escalation logic must catch in Malayalam, for example നീര് (swelling), നെഞ്ചുവേദന (chest pain), തലകറക്കം (dizziness), വീണു (fell), പനി (fever), മരവിപ്പ് (numbness), together with their colloquial variants. These should be handled by the language model with a tested list as a safety net, not by exact keyword matching alone.

---

## 4. How it works: the consultation-to-plan pipeline

```
Record consultation (Malayalam / mixed)
      ↓
Transcribe (Malayalam speech to text)
      ↓
Extract structured plan  ── medicines, exercises, warnings, follow-ups
      ↓
Read-back & confirm      ── in Malayalam, flagged items highlighted
      ↓
Active recovery plan
      ├── Medicine reminders (spoken in Malayalam)
      ├── Exercise sessions (camera coaching, Malayalam feedback)
      ├── Voice helper context & escalation rules
      └── Caregiver view
```

### 4.1 Record and transcribe
- One tap (or "ഡോക്ടർ പറയുന്നത് റെക്കോർഡ് ചെയ്യൂ" in Circle mode) starts recording, with a clear consent prompt before the first use.
- Audio is transcribed with timestamps. The full Malayalam transcript is always kept and searchable.

### 4.2 Extract the plan
The transcript is turned into structured data by an LLM with a strict schema:

- **Medicines:** name, dose, frequency or times, duration, with or without food, special notes.
- **Exercises:** matched to the app's exercise catalogue, with sets, reps, hold time, frequency per day, and the duration of the programme.
- **Warnings:** signs the doctor said to watch for, and what to do about them (these become the helper's escalation triggers).
- **Restrictions:** movements or loads to avoid, weight-bearing limits.
- **Follow-ups:** next appointment dates, tests due.

Each extracted item keeps a link to **the exact sentence in the transcript** it came from, so the user can hear or read the source.

Plan data is stored in a **language-neutral structure** (drug names in Latin script, numbers as numbers, times as clock times), and rendered into Malayalam for display and speech. This keeps the data clean and lets the caregiver view switch to English.

### 4.3 Read-back and confirm
Because a wrong dose or wrong exercise is a real risk, nothing becomes active until it is confirmed:

- The app **reads the plan aloud in Malayalam**, item by item, and shows it on screen in large text ("ഈ ഗുളിക രാവിലെ ഭക്ഷണത്തിന് ശേഷം ഒന്ന് കഴിക്കണം. ശരിയാണോ?").
- The elder says "ശരിയാണ്" or "അല്ല", or taps Confirm or Fix. A caregiver can confirm remotely.
- Items the model was unsure about (unclear dose, mumbled drug name, ambiguous timing, anything not in the catalogue) are **highlighted and must be resolved** before they are activated.
- Doses are never guessed. If the transcript doesn't state a dose, the app asks the user to check with the doctor or the prescription slip.

### 4.4 Plan updates
- A later consultation produces a **diff**: "Added: exercise X. Stopped: medicine Y. Changed: Z from 5 mg to 10 mg." The user confirms it the same way.
- Previous plans are kept as history.

---

## 5. Features driven by the plan

### 5.1 Exercise form checking (computer vision)
- The exercises come from the confirmed plan, mapped to a catalogue with each movement defined as data: target joints, angle range, tempo and common mistakes.
- The camera and pose estimation track landmarks, compute joint angles and range of motion, and count good repetitions.
- Live spoken feedback in Malayalam, for example "കുറച്ചുകൂടി ഉയർത്തൂ" (lift a little higher) and "നന്നായി, ഇനി മൂന്ന് തവണ കൂടി" (good, three more times). Feedback phrases are short, fixed and pre-recorded or pre-generated, so they play instantly during movement.
- Each session is scored on completion and form, and the history is shown to the caregiver.
- Restrictions from the doctor cap the movement range (for example "no bending past 90 degrees").

### 5.2 Medicine adherence
- Reminders are scheduled automatically from the confirmed plan, with the notification text and the spoken reminder in Malayalam.
- The elder confirms with a tap or by saying "കഴിച്ചു" (taken).
- Missed or late doses are logged and sent to the caregiver.
- Stop dates and dose changes from later consultations update the schedule.

### 5.3 Voice helper for small discomforts
- Talk to it in plain Malayalam, and it answers by voice in Malayalam.
- It knows the current plan, restrictions and the doctor's warning signs, so its answers are specific to this person's recovery.
- **Escalation:** when symptoms match the doctor's warning signs, or look serious in general (sudden severe pain, swelling with heat or redness, chest pain, a fall with injury, new numbness, fever after surgery), the helper stops giving advice and:
  - tells the user clearly, in Malayalam, to contact the doctor or emergency services,
  - offers a one-tap call to the caregiver or an emergency number,
  - logs the event for the caregiver.
- It never diagnoses and never changes doses or the plan. Only a consultation or a confirmed edit can do that.
- If it is not sure it understood the elder (low transcription confidence), it asks them to repeat or rephrase instead of guessing.

### 5.4 Doctor notes
- Summary, instructions and the full Malayalam transcript for every visit, readable and playable aloud.
- Ask the helper "നടക്കുന്നതിനെക്കുറിച്ച് ഡോക്ടർ എന്താണ് പറഞ്ഞത്?" (what did the doctor say about walking?) and it answers from the transcript.

---

## 6. Two ways to use the app (both always available)

The mode is chosen at onboarding, switchable from the home screen and remembered. **Both modes are in Malayalam by default.**

### 6.1 Circle mode (full voice navigation)
- One **big circle** fills the screen. Tap it and speak in Malayalam.
- Everything is spoken back in Malayalam, including the plan confirmation read-back.
- The circle's colour and animation show the state: idle, listening, thinking, speaking. A short line of Malayalam text under the circle shows what the app heard, so the elder can see and correct misrecognition.

### 6.2 Simple button mode
- Four large buttons: **വ്യായാമം** (Exercise), **മരുന്ന്** (Medicines), **സഹായി** (Helper), **ഡോക്ടറുടെ കുറിപ്പ്** (Doctor Notes).
- One action per screen, high contrast, and a persistent big **സഹായം വിളിക്കുക** (Call for help) button.
- The plan confirmation is a large ശരി / തിരുത്തുക (Yes / Fix) card per item.

### 6.3 Accessibility rules for both modes
- Touch targets of about 72 px or more, and text of 24 pt or larger by default, tested with Malayalam script.
- High contrast, and colour is never the only signal.
- No timeouts that rush the user, and a confirmation before anything destructive.
- Haptic feedback on key actions.
- An English toggle for caregivers and for elders who prefer it.

---

## 7. Data model (simplified)

```json
{
  "plan": {
    "version": 3,
    "createdFrom": "consultation_2026-12-02",
    "language": "ml-IN",
    "status": "confirmed",
    "medicines": [
      {
        "name": "string (Latin script)",
        "dose": "string",
        "times": ["08:00", "20:00"],
        "withFood": true,
        "startDate": "date",
        "endDate": "date | null",
        "sourceQuote": { "start": 124.5, "end": 131.0 },
        "transcriptTextMl": "string (the Malayalam sentence it came from)",
        "confidence": 0.93,
        "needsReview": false
      }
    ],
    "exercises": [
      {
        "catalogId": "sit_to_stand",
        "sets": 3,
        "reps": 10,
        "holdSeconds": 0,
        "timesPerDay": 2,
        "maxRangeDegrees": 90,
        "sourceQuote": { "start": 210.0, "end": 218.5 },
        "needsReview": false
      }
    ],
    "warnings": [
      { "sign": "swelling around the knee", "signMl": "കാൽമുട്ടിന് ചുറ്റും നീര്", "action": "call the doctor the same day" }
    ],
    "restrictions": ["no stairs without support"],
    "followUps": [{ "date": "date", "purpose": "string" }]
  }
}
```

---

## 8. Suggested tech stack (Expo)

| Area | Choice | Notes |
|---|---|---|
| App framework | Expo SDK, React Native, TypeScript, Expo Router | Demoable on a phone |
| Localisation | `i18next` (or similar) with Malayalam as the default and English as the second language | All strings externalised from day one |
| Fonts | Noto Sans Malayalam via `expo-font` | Verify large-size rendering on real devices |
| Camera | `expo-camera` | Live frames or recorded clips |
| Pose estimation | TensorFlow.js pose model (`@tensorflow/tfjs-react-native` with `expo-gl`) for Expo Go, or MediaPipe Pose in a development build | A dev build is faster and more accurate |
| Recording | `expo-audio` or `expo-av` | Consultation and voice commands |
| Transcription | Malayalam-capable speech-to-text through a small backend (see section 3.3) | Timestamps needed for source quotes |
| Plan extraction | LLM with a strict JSON schema and validation, through the backend | Output is validated against the schema and the exercise catalogue |
| Voice helper | LLM call through the backend, with the confirmed plan and escalation rules in its context | Keeps API keys off the device |
| Speech output | Malayalam TTS (cloud voice preferred, device voice via `expo-speech` as a fallback) | Pre-generate and cache the fixed phrases |
| Reminders | `expo-notifications` (local, scheduled) | Reliable for demos |
| Storage | `expo-sqlite` | Plans, sessions, transcripts, logs |
| Calling | `Linking` with `tel:` | One-tap call |
| Backend | Small Node or Python service | Can run locally for the demo |

> Real-time pose estimation in Expo Go can be slow on mid-range phones. For the demo, use a lightweight model at a reduced frame rate, or analyse a short recorded clip.

---

## 9. Screens

1. **Onboarding:** language (Malayalam by default), choose mode, add the caregiver, consent for recording.
2. **Home:** Circle or Button.
3. **Record consultation** and processing status.
4. **Plan review:** Malayalam read-back, flagged items, Confirm or Fix.
5. **Exercise session:** camera, skeleton overlay, reps, Malayalam spoken feedback, summary.
6. **Medicines:** today's schedule and taken/missed status.
7. **Helper chat:** voice conversation and escalation screen.
8. **Doctor notes:** summaries, transcripts and plan history.
9. **Caregiver view:** adherence, exercise progress, flagged events, plan confirmation (Malayalam or English).

---

## 10. Safety and privacy

- The app is a recovery **support** tool, not a medical device, and it does not diagnose or treat.
- **The plan is only as good as the transcript.** Malayalam speech recognition makes mistakes, especially on drug names and numbers. Hence the confirmation step, the flagged uncertain items, the source quote for every item, and no guessed doses.
- The helper's escalation list is conservative: when unsure, it tells the user to contact the doctor.
- The helper cannot edit the plan. Only a recorded consultation or a confirmed manual edit can.
- Camera frames are processed on the device where possible, and video is not stored by default.
- Audio and transcripts are stored locally unless the user opts in to sharing with a caregiver.
- Clear consent before every consultation recording, and a reminder to ask the doctor's permission.

---

## 11. Evaluation (what to measure)

| What | How |
|---|---|
| Malayalam speech recognition quality | Word error rate on 20 or more recorded mock consultations and commands, from several speakers including elderly ones, with and without background noise |
| Plan extraction accuracy | Compare the extracted plan with the scripted ground truth for medicine names, doses, times and exercises |
| Errors caught by confirmation | Count mistakes the read-back step surfaces before activation |
| Command understanding | Percentage of spoken commands correctly mapped to intent, across phrasings and dialects |
| Exercise rep counting | Compare the app's count with a manual count |
| Usability | Informal sessions with a few elders using Circle and Button modes |

---

## 12. Demo plan (about 5 minutes)

1. In **Circle mode** (Malayalam), say "ഡോക്ടർ പറയുന്നത് റെക്കോർഡ് ചെയ്യൂ". Play a short scripted consultation in Malayalam with English medical terms mixed in: two medicines, two exercises, one warning sign.
2. Show the transcript turning into a structured plan, with one deliberately vague item highlighted for review.
3. The app **reads the plan aloud in Malayalam** and the user confirms by voice, fixing the flagged item.
4. A medicine reminder fires in Malayalam from the new plan. Say "കഴിച്ചു" and see it logged.
5. Start the prescribed exercise: the camera tracks the skeleton, reps are counted, and a Malayalam correction is given for a deliberately wrong movement.
6. Say that the knee is swollen and hot. The helper recognises the doctor's warning sign, escalates in Malayalam and offers a call.
7. Switch to **Button mode** and show the same plan through four large Malayalam buttons.

---

## 13. Build order

1. Project setup, Malayalam localisation and fonts, theme, the two home screens and the mode switch.
2. Plan data model, storage and local reminders from a hand-entered plan.
3. **Malayalam voice loop:** record, transcribe, reply, speak. Benchmark speech providers here, before building anything on top.
4. Consultation pipeline: transcript, extraction, schema validation, Malayalam read-back and confirm.
5. Voice helper with plan context and escalation rules.
6. Exercise screen with pose estimation and angle-based rep counting for one exercise, then two or three, with pre-generated Malayalam feedback.
7. Plan diff on later consultations, caregiver view and polish.

## 14. Open questions

- Which Malayalam speech-to-text and text-to-speech providers perform best on your test recordings?
- Which two or three exercises will the demo catalogue support?
- Do you want an English fallback inside the voice flow, or only in the UI toggle?
- Expo Go or a development build for the demo?
- Does the caregiver confirm plans remotely in version one, or later?
