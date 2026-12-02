import React, { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { Button, Copy, useWords } from "./ui";
import { useVoice } from "./voice";
export function Mic({
  onFinal,
  round = false,
  onPress,
  fill,
}: {
  onFinal: (s: string) => void;
  round?: boolean;
  onPress?: () => void;
  fill?: string;
}) {
  const w = useWords(),
    v = useVoice(onFinal);
  const cancel = React.useRef(v.cancel);
  cancel.current = v.cancel;
  useFocusEffect(useCallback(() => () => cancel.current(), []));
  return (
    <>
      <Button
        round={round}
        primary
        fill={fill}
        label={w(v.phase === "idle" ? "talk" : v.phase === "listening" ? "stopListening" : v.phase)}
        onPress={() => {
          onPress?.();
          v.toggle();
        }}
      />
      {v.phase === "listening" && <Copy small>{w("listening")}</Copy>}
      {v.heard ? <Copy>{v.heard}</Copy> : null}
    </>
  );
}
