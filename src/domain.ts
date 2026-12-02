export type Kind =
  "medicine" | "exercise" | "warning" | "restriction" | "followup";
export interface Item {
  id: string;
  visit: string;
  source: number;
  quote?: string;
  kind: Kind;
  action: "add" | "change" | "stop";
  label: string;
  instruction: string;
  dose: string;
  times: string[];
  startDate: string;
  endDate: string;
  catalogue: string;
  needsReview: boolean;
  weekdays?: number[];
  sets?: number | null;
  reps?: number | null;
  holdSeconds?: number | null;
  maxRangeDegrees?: number | null;
}
export interface Visit {
  id: string;
  date: string;
  uri: string;
  segments: { start: number; end: number; text: string }[];
  summary: string;
  processed: boolean;
}
export interface Prescription {
  id: string;
  date: string;
  uri: string;
  text: string;
}
export interface Entry {
  id: string;
  kind: "taken" | "exercise" | "warning" | "unacknowledged";
  label: string;
  at: string;
  scheduled?: string;
  seconds?: number;
  reps?: number;
  formScore?: number;
  angle?: number;
  bestAngle?: number;
  durationSeconds?: number;
}
export interface Plan {
  revision: number;
  active: Item[];
  drafts: Item[];
  events: Entry[];
}
export interface State extends Plan {
  visits: Visit[];
  prescriptions?: Prescription[];
  history: { revision: number; at: string; active: Item[] }[];
  language: "ml" | "en";
  languageChosen?: boolean;
  welcomeAudio?: boolean;
  reminderSnoozes?: Record<string, { at: number; revision: number }>;
  mode: "circle" | "buttons";
  contact: string;
  onboarded: boolean;
  sharing: boolean;
}
export function initial(): State {
  return {
    revision: 0,
    active: [],
    drafts: [],
    events: [],
    visits: [],
    history: [],
    language: "ml",
    mode: "circle",
    contact: "",
    onboarded: false,
    sharing: false,
  };
}
function validDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const date = new Date(s + "T12:00:00Z");
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === s;
}
export function confirmItem(
  state: State,
  item: Item,
  target: string,
  revision: number,
  catalogue: string[],
): State {
  const draft = state.drafts.find((d) => d.id === item.id);
  if (
    revision !== state.revision ||
    !draft ||
    item.visit !== draft.visit ||
    item.source !== draft.source ||
    item.kind !== draft.kind ||
    item.action !== draft.action
  )
    throw Error("stale");
  if (item.needsReview || !item.label.trim() || !item.instruction.trim())
    throw Error("review");
  let active = [...state.active];
  if (item.action !== "add") {
    if (!active.some((a) => a.id === target && a.kind === item.kind))
      throw Error("target");
    active = active.filter((a) => a.id !== target);
  }
  if (item.action !== "stop") {
    if (
      item.kind === "medicine" &&
      (!/[a-z]/i.test(item.label) ||
        !item.dose.trim() ||
        !item.times.length ||
        item.times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))
    )
      throw Error("medicine");
    if (
      (item.startDate && !validDate(item.startDate)) ||
      (item.endDate && !validDate(item.endDate)) ||
      (item.startDate && item.endDate && item.endDate < item.startDate)
    )
      throw Error("date");
    if (item.kind === "exercise" && !catalogue.includes(item.catalogue))
      throw Error("catalogue");
    if (
      item.kind === "medicine" &&
      (!item.weekdays?.length ||
        item.weekdays.some((d) => !Number.isInteger(d) || d < 0 || d > 6))
    )
      throw Error("days");
    active.push({
      ...item,
      id: item.action === "change" ? target : item.id,
      times: [...new Set(item.times)].sort(),
    });
  }
  return {
    ...state,
    revision: revision + 1,
    active,
    drafts: state.drafts.filter((d) => d.id !== item.id),
    history: [
      ...state.history,
      { revision: revision + 1, at: new Date().toISOString(), active },
    ],
  };
}
export function dayKey(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join("-");
}
export function occurrences(items: Item[], day: Date) {
  const key = dayKey(day);
  return items
    .filter(
      (i) =>
        i.kind === "medicine" &&
        i.weekdays?.includes(day.getDay()) &&
        (!i.startDate || key >= i.startDate) &&
        (!i.endDate || key <= i.endDate),
    )
    .flatMap((item) =>
      item.times.map((time) => {
        const [h, m] = time.split(":").map(Number);
        const at = new Date(day);
        at.setHours(h, m, 0, 0);
        return { id: [item.id, key, time].join("/"), item, time, at };
      }),
    )
    .sort((a, b) => +a.at - +b.at);
}
export function logOnce(state: State, event: Entry): State {
  return state.events.some((e) => e.id === event.id)
    ? state
    : { ...state, events: [...state.events, event] };
}
export interface VisionPrescription {
  catalogue: string;
  instruction: string;
  restrictions: string[];
  sets?: number | null;
  reps?: number | null;
  holdSeconds?: number | null;
  maxRangeDegrees?: number | null;
}
export type VisionEvent =
  | { kind: "tracking"; available: boolean }
  | { kind: "metrics"; angle: number; bestAngle: number; formStatus: string }
  | { kind: "rep"; count: number; angle?: number; bestAngle?: number }
  | { kind: "cue"; phrase: string }
  | {
      kind: "complete";
      reps: number;
      formScore?: number;
      bestAngle?: number;
      durationSeconds?: number;
      trackingLosses?: number;
    };
export interface VisionAdapter {
  supports(prescription: VisionPrescription): boolean;
  start(
    prescription: VisionPrescription,
    receive: (e: VisionEvent) => void,
  ): Promise<void>;
  stop(): Promise<void>;
}
