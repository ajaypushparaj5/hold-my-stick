import { requireOptionalNativeModule } from "expo-modules-core";
import { requireNativeViewManager } from "expo-modules-core";
import type React from "react";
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
export const VisionCamera = (() => {
  try {
    return requireNativeViewManager("HoldVision") as React.ComponentType<{
      style?: unknown;
    }>;
  } catch {
    return (() => null) as React.ComponentType<{ style?: unknown }>;
  }
})();
const name = (process.env.EXPO_PUBLIC_VISION_MODULE || "HoldVision").trim();
const bridge = name ? requireOptionalNativeModule<Bridge>(name) : null;
let activeSession: symbol | undefined;
export function visionAdapter(): VisionAdapter | null {
  if (!bridge) return null;
  const native = bridge;
  let listener: { remove: () => void } | undefined;
  const owner = Symbol();
  return {
    supports: (p) => native.supports(p),
    start: async (p, deliver) => {
      if (activeSession) throw new Error("An exercise session is already running.");
      activeSession = owner;
      let tracking = false;
      try {
        listener = native.addListener("session", (event) => {
          if (event.kind === "tracking") tracking = event.available;
          if (event.kind === "tracking" || tracking) deliver(event);
        });
        await native.start(p);
      } catch (e) {
        listener?.remove();
        if (activeSession === owner) activeSession = undefined;
        throw e;
      }
    },
    stop: async () => {
      if (activeSession !== owner) return;
      listener?.remove();
      try {
        await native.stop();
      } finally {
        activeSession = undefined;
      }
    },
  };
}
