import * as SecureStore from "expo-secure-store";
import { config } from "./config";
import { confirmItem, type Item, type Plan } from "./domain";
import { current, update } from "./storage";
import { progress } from "./adherence";
export const key = (remote = false) =>
  SecureStore.getItemAsync(remote ? "caregiver" : "elder");
export const setKey = (value: string, remote = false) =>
  SecureStore.setItemAsync(remote ? "caregiver" : "elder", value);
export async function api(
  path: string,
  method = "GET",
  data?: unknown,
  remote = false,
) {
  if (!config.endpoint) throw Error("config");
  const token = await key(remote);
  const multipart = data instanceof FormData;
  const response = await fetch(config.endpoint + path, {
    method,
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(multipart ? {} : { "Content-Type": "application/json" }),
    },
    body:
      data === undefined ? undefined : multipart ? data : JSON.stringify(data),
  });
  if (!response.ok)
    throw Error(
      response.status === 409 ? "stale" : "service " + response.status,
    );
  return response.json();
}
let syncing = false;
export async function sync() {
  if (syncing || !current().sharing) return;
  syncing = true;
  try {
    const reviews: {
      id: number;
      revision: number;
      item: Item;
      draftId: string;
      target: string;
    }[] = await api("/reviews");
    for (const r of reviews) {
      if (!current().sharing) return;
      if (r.revision === current().revision && r.draftId === r.item.id) {
        update((s) =>
          confirmItem(s, r.item, r.target, r.revision, config.catalogue),
        );
      }
      await api("/reviews/" + r.id, "DELETE");
    }
    if (!current().sharing) return;
    const { revision, active, drafts } = current();
    const events = progress(current(), new Date(), config.horizon, config.late);
    const payload: Plan = { revision, active, drafts, events };
    await api("/snapshot", "PUT", payload);
  } finally {
    syncing = false;
  }
}

export async function exerciseReport(body: {
  language: "ml" | "en";
  exercise: string;
  instruction: string;
  reps: number;
  bestAngle?: number;
  formScore?: number;
  durationSeconds?: number;
  trackingLosses: number;
}) {
  return (await api("/exercise/report", "POST", body)) as {
    forElder: string;
    forClinician: string;
  };
}
