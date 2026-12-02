import * as N from "expo-notifications";
import { Platform } from "react-native";
import { occurrences } from "./domain";
import { current } from "./storage";
import { config } from "./config";
N.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
export async function permission() {
  if (Platform.OS === "android")
    await N.setNotificationChannelAsync("medicine", {
      name: "മരുന്ന്",
      importance: N.AndroidImportance.HIGH,
      sound: "reminder.wav",
    });
  return (await N.requestPermissionsAsync()).granted;
}
let queue = Promise.resolve();
export function reconcile() {
  const run = async () => {
    if (!(await N.getPermissionsAsync()).granted) return;
    const now = new Date(),
      state = current();
    const scheduled = await N.getAllScheduledNotificationsAsync();
    const desired = new Map<
      string,
      { at: Date; body: string; title: string }
    >();
    for (let offset = 0; offset < config.horizon; offset++) {
      const day = new Date(now);
      day.setDate(day.getDate() + offset);
      for (const o of occurrences(state.active, day)) {
        const snooze = state.reminderSnoozes?.[o.id];
        const at = snooze?.revision === state.revision && snooze.at > +o.at
          ? new Date(snooze.at) : o.at;
        if (at > now && !state.events.some((e) => e.id === o.id))
          desired.set(o.id, {
            at,
            body: "",
            title:
              state.language === "ml" ? "മരുന്നിന്റെ സമയം" : "Medicine reminder",
          });
      }
    }
    for (const n of scheduled) {
      const id = n.content.data?.occurrence;
      if (typeof id !== "string") continue;
      const d = desired.get(id);
      if (
        d &&
        n.content.data?.epoch === +d.at &&
        n.content.body === d.body &&
        n.content.title === d.title
      )
        desired.delete(id);
      else await N.cancelScheduledNotificationAsync(n.identifier);
    }
    for (const [id, d] of desired)
      await N.scheduleNotificationAsync({
        identifier: id,
        content: {
          title: d.title,
          body: d.body,
          sound: "reminder.wav",
          data: { occurrence: id, epoch: +d.at },
        },
        trigger: {
          type: N.SchedulableTriggerInputTypes.DATE,
          date: d.at,
          channelId: "medicine",
        },
      });
  };
  queue = queue.catch(() => {}).then(run);
  return queue;
}
