import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  confirmItem,
  occurrences,
  logOnce,
  type Item,
} from "../src/domain.ts";
import { helpDestination, intent, urgent } from "../src/intents.ts";
const item: Item = {
  id: "visit/0",
  visit: "visit",
  source: 0,
  kind: "medicine",
  action: "add",
  label: "Example A",
  dose: "one mock unit",
  instruction: "Mock consultation only",
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  times: ["08:00"],
  startDate: "",
  endDate: "",
  catalogue: "",
  needsReview: false,
};
test("unclear dose cannot become active or schedule reminders", () => {
  const s = { ...initial(), drafts: [item] };
  for (const fields of [
    { dose: "" },
    { times: [] },
    { weekdays: [] },
    { needsReview: true },
    { times: ["24:00"] },
    { startDate: "2026-02-31" },
  ])
    assert.throws(() => confirmItem(s, { ...item, ...fields }, "", 0, []));
  assert.equal(occurrences(s.active, new Date()).length, 0);
});
test("confirmed change requires a matching revision and target, omission preserves prior items", () => {
  const later: Item = {
    ...item,
    id: "v2/1",
    action: "change",
    dose: "changed mock amount",
  };
  const base = confirmItem({ ...initial(), drafts: [item] }, item, "", 0, []);
  const pending = { ...base, drafts: [later] };
  assert.throws(() => confirmItem(pending, later, item.id, 0, []));
  assert.throws(() => confirmItem(pending, later, "removed", 1, []));
  const next = confirmItem(pending, later, item.id, 1, []);
  assert.equal(next.active[0].id, item.id);
  assert.equal(next.history[0].active[0].dose, item.dose);
  const add = { ...item, id: "v2/2", kind: "restriction" as const };
  assert.equal(
    confirmItem({ ...next, drafts: [add] }, add, "", 2, []).active.length,
    2,
  );
  const stop = { ...item, action: "stop" as const, id: "v3/0" };
  assert.equal(
    confirmItem({ ...next, drafts: [stop] }, stop, item.id, 2, []).active
      .length,
    0,
  );
});
test("unsupported exercises remain pending", () => {
  const exercise = {
    ...item,
    kind: "exercise" as const,
    catalogue: "test-only",
  };
  const state = { ...initial(), drafts: [exercise] };
  assert.throws(() => confirmItem(state, exercise, "", 0, []));
  assert.equal(
    confirmItem(state, exercise, "", 0, ["test-only"]).active.length,
    1,
  );
});
test("occurrences respect stop dates and acknowledgements are idempotent", () => {
  const med = { ...item, endDate: "2026-12-02" };
  const [row] = occurrences([med], new Date(2026, 11, 2));
  assert.equal(occurrences([med], new Date(2026, 11, 3)).length, 0);
  const event = {
    id: row.id,
    kind: "taken" as const,
    label: med.label,
    at: row.at.toISOString(),
  };
  assert.equal(logOnce(logOnce(initial(), event), event).events.length, 1);
});
test("questions and negations cannot acknowledge a dose", () => {
  assert.equal(intent("കഴിച്ചു"), "taken");
  for (const t of ["ഇന്നത്തെ മരുന്ന് കഴിച്ചോ?", "കഴിച്ചില്ല", "not taken"])
    assert.notEqual(intent(t), "taken");
  assert.equal(intent("ഡോക്ടർ പറയുന്നത് റെക്കോർഡ് ചെയ്യൂ"), "record");
  assert.equal(urgent("എന്റെ കാൽമുട്ടിൽ നീരും ചൂടും ഉണ്ട്"), true);
});
test("Help distinguishes navigation commands from care questions", () => {
  assert.equal(helpDestination("Open Medicines."), "/medicine");
  assert.equal(helpDestination("വ്യായാമം തുറക്കൂ"), "/exercise");
  assert.equal(helpDestination("ഡോക്ടറുടെ നിർദ്ദേശങ്ങൾ തുറക്കൂ"), "/notes");
  assert.equal(
    helpDestination("What medicine did the doctor prescribe?"),
    undefined,
  );
  assert.equal(helpDestination("എന്ത് വ്യായാമമാണ് ചെയ്യേണ്ടത്?"), undefined);
});
