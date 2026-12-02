import React, { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { Button, Copy, useWords } from "./ui";
import { useVoice } from "./voice";
export function Mic({
  onFinal,
  round = false,
}: {
  onFinal: (s: string) => void;
  round?: boolean;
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
        label={w(v.phase === "idle" ? "talk" : v.phase)}
        onPress={v.toggle}
      />
      {v.heard ? <Copy>{v.heard}</Copy> : null}
    </>
  );
}
