import * as SQLite from "expo-sqlite";
import { useSyncExternalStore } from "react";
import { initial, type State } from "./domain";
const db = SQLite.openDatabaseSync("recovery.sqlite");
db.execSync(
  "CREATE TABLE IF NOT EXISTS recovery(id INTEGER PRIMARY KEY, data TEXT NOT NULL)",
);
const row = db.getFirstSync<{ data: string }>(
  "SELECT data FROM recovery WHERE id=1",
);
let state: State = row ? JSON.parse(row.data) : initial();
const listeners = new Set<() => void>();
export const current = () => state;
export function update(change: (s: State) => State) {
  const next = change(state);
  if (next === state) return;
  db.runSync(
    "INSERT OR REPLACE INTO recovery VALUES(1,?)",
    JSON.stringify(next),
  );
  state = next;
  listeners.forEach((fn) => fn());
}
export const useRecovery = () =>
  useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, current);
