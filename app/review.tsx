import React from "react";
import { Image } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useRecovery, update } from "../src/storage";
import { Screen, Button, Copy, useWords, run } from "../src/ui";
import { confirmItem } from "../src/domain";
import { config } from "../src/config";
import { ReviewCard } from "../src/ReviewCard";
import { useExcerpt } from "./notes";
export default function Review() {
  const { record, origin } = useLocalSearchParams<{
    record?: string;
    origin?: string;
  }>();
  const [position, setPosition] = React.useState(0);
  const s = useRecovery(),
    w = useWords(),
    play = useExcerpt(),
    drafts = record
      ? s.drafts.filter((item) => item.visit === record)
      : s.drafts,
    draft = drafts[position % Math.max(1, drafts.length)],
    visit = s.visits.find((v) => v.id === draft?.visit),
    source = visit?.segments[draft?.source],
    photo = s.prescriptions?.find(
      (item) => item.id === (record || draft?.visit),
    );
  return (
    <Screen title={w("review")}>
      {!!photo && (
        <Image
          source={{ uri: photo.uri }}
          accessibilityLabel={w("uploadPrescription")}
          style={{ height: 260, width: "100%" }}
          resizeMode="contain"
        />
      )}
      {drafts.length > 1 && (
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
          source={source?.text || draft.quote}
          dailyOption={!!photo}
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
      {(origin === "consultation" || !!visit) && (
        <Button
          label={w("exercise")}
          onPress={() => router.replace("/exercise")}
        />
      )}
      {(origin === "prescription" || !!photo) && (
        <Button
          label={w("medicineSchedule")}
          onPress={() =>
            router.replace({
              pathname: "/medicine",
              params: { view: "schedule" },
            })
          }
        />
      )}
    </Screen>
  );
}
