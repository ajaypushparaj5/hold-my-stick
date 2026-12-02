import { requireOptionalNativeModule } from "expo-modules-core";
import type { VisionAdapter, VisionEvent, VisionPrescription } from "./domain";
type Bridge = {
  supports: (p: VisionPrescription) => boolean;
  start: (p: VisionPrescription) => Promise<void>;
  stop: () => Promise<void>;
  addListener: (
    name: "session",
    cb: (event: VisionEvent) => void,
  ) => { remove: () => void };
};
const name = process.env.EXPO_PUBLIC_VISION_MODULE?.trim();
const bridge = name ? requireOptionalNativeModule<Bridge>(name) : null;
export function visionAdapter(): VisionAdapter | null {
  if (!bridge) return null;
  const native = bridge;
  let listener: { remove: () => void } | undefined;
  return {
    supports: (p) => native.supports(p),
    start: async (p, deliver) => {
      let tracking = false;
      listener = native.addListener("session", (event) => {
        if (event.kind === "tracking") tracking = event.available;
        if (event.kind === "tracking" || tracking) deliver(event);
      });
      try {
        await native.start(p);
      } catch (e) {
        listener.remove();
        throw e;
      }
    },
    stop: async () => {
      listener?.remove();
      await native.stop();
    },
  };
}
