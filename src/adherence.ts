import { occurrences, type State, type Entry } from "./domain";
/** Report the plan in force at each due time, including doses removed in later visits. */
export function progress(
  state: State,
  now: Date,
  days: number,
  graceMinutes: number,
): Entry[] {
  const events = new Map(state.events.map((e) => [e.id, e]));
  const first = new Date(now);
  first.setDate(first.getDate() - days + 1);
  first.setHours(0, 0, 0, 0);
  for (const [idx, revision] of state.history.entries()) {
    const start = new Date(Math.max(+first, Date.parse(revision.at)));
    const end = new Date(
      Math.min(
        +now,
        Date.parse(state.history[idx + 1]?.at || now.toISOString()),
      ),
    );
    for (
      const day = new Date(start);
      day <= end;
      day.setDate(day.getDate() + 1)
    ) {
      day.setHours(0, 0, 0, 0);
      for (const due of occurrences(revision.active, day)) {
        if (
          due.at < start ||
          due.at >= end ||
          +now - +due.at < graceMinutes * 60000 ||
          events.has(due.id)
        )
          continue;
        events.set(due.id, {
          id: due.id,
          kind: "unacknowledged",
          at: due.at.toISOString(),
          scheduled: due.at.toISOString(),
          label: due.item.label,
        });
      }
    }
  }
  return [...events.values()].sort((a, b) => a.at.localeCompare(b.at));
}
