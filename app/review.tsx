import React from "react";
import { useRecovery, update } from "../src/storage";
import { Screen, Button, Copy, useWords, run } from "../src/ui";
import { confirmItem } from "../src/domain";
import { config } from "../src/config";
import { ReviewCard } from "../src/ReviewCard";
import { useExcerpt } from "./notes";
export default function Review() {
  const [position, setPosition] = React.useState(0);
  const s = useRecovery(),
    w = useWords(),
    play = useExcerpt(),
    draft = s.drafts[position % Math.max(1, s.drafts.length)],
    visit = s.visits.find((v) => v.id === draft?.visit),
    source = visit?.segments[draft?.source];
  return (
    <Screen title={w("review")}>
      {s.drafts.length > 1 && (
        <Button
          label={w("reviewLater")}
          onPress={() => setPosition((p) => p + 1)}
        />
      )}
      {draft ? (
        <ReviewCard
          key={draft.id}
          draft={draft}
          active={s.active}
          source={source?.text}
          play={
            visit && source
              ? () => run(() => play(visit.uri, source.start, source.end))
              : undefined
          }
          approve={async (item, target) => {
            update((v) =>
              confirmItem(v, item, target, s.revision, config.catalogue),
            );
          }}
        />
      ) : (
        <Copy>{w("done")}</Copy>
      )}
    </Screen>
  );
}
