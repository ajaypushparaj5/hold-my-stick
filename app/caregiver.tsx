import React, { useState } from "react";
import { Alert } from "react-native";
import { api, setKey, sync } from "../src/api";
import { current, useRecovery, update } from "../src/storage";
import {
  Screen,
  Button,
  Card,
  Field,
  Copy,
  useWords,
  run,
  ask,
} from "../src/ui";
import { ReviewCard, description } from "../src/ReviewCard";
import { confirmItem, type Plan } from "../src/domain";
import { config } from "../src/config";
import { progress } from "../src/adherence";
export default function Caregiver() {
  const s = useRecovery(),
    w = useWords(),
    [code, C] = useState(""),
    [invite, I] = useState(""),
    [shared, S] = useState<Plan | null>(null),
    [remote, R] = useState(false);
  const data = remote
      ? shared
      : { ...s, events: progress(s, new Date(), config.horizon, config.late) },
    draft = data?.drafts[0];
  async function refresh() {
    S(await api("/snapshot", "GET", undefined, true));
    R(true);
  }
  return (
    <Screen title={w("caregiver")}>
      <Button
        label={w("changeLang")}
        onPress={() =>
          update((v) => ({ ...v, language: v.language === "ml" ? "en" : "ml" }))
        }
      />
      <Button primary={!remote} label={w("local")} onPress={() => R(false)} />
      <Button
        primary={remote}
        label={w("remote")}
        onPress={() => run(refresh)}
      />
      {!remote && (
        <>
          <Button
            label={w("share")}
            onPress={() =>
              ask(w("shareConsent"), () =>
                run(async () => {
                  const r = await api("/sharing", "POST");
                  update((v) => ({ ...v, sharing: true }));
                  I(r.code);
                  await sync();
                }),
              )
            }
          />
          {invite && <Copy>{invite}</Copy>}
          {s.sharing && (
            <Button
              label={w("unshare")}
              onPress={() =>
                ask(w("unshare"), () =>
                  run(async () => {
                    await api("/sharing", "DELETE");
                    update((v) => ({ ...v, sharing: false }));
                    I("");
                  }),
                )
              }
            />
          )}
          <Field
            autoCapitalize="none"
            label={w("code")}
            value={code}
            onChangeText={C}
          />
          <Button
            label={w("pair")}
            onPress={() =>
              run(async () => {
                const r = await api("/pair", "POST", { code: code.trim() });
                await setKey(r.token, true);
                C("");
                await refresh();
              })
            }
          />
        </>
      )}
      {remote && <Button label={w("refresh")} onPress={() => run(refresh)} />}
      {data && (
        <>
          <Copy>
            {w("snapshot")} · {data.revision}
          </Copy>
          {data.active.map((i) => (
            <Card key={i.id}>
              <Copy>{description(i)}</Copy>
            </Card>
          ))}
          {draft && (
            <ReviewCard
              key={draft.id + remote + data.revision}
              draft={draft}
              active={data.active}
              source={draft.quote}
              approve={async (item, target) => {
                if (remote) {
                  confirmItem(
                    { ...current(), ...data },
                    item,
                    target,
                    data.revision,
                    config.catalogue,
                  );
                  await api(
                    "/reviews",
                    "POST",
                    { revision: data.revision, draftId: item.id, item, target },
                    true,
                  );
                  Alert.alert(w("queued"));
                  S(null);
                } else
                  update((v) =>
                    confirmItem(
                      v,
                      item,
                      target,
                      data.revision,
                      config.catalogue,
                    ),
                  );
              }}
            />
          )}
          <Copy>{w("progress")}</Copy>
          {[...data.events].reverse().map((e) => (
            <Card key={e.id}>
              <Copy>
                {w(e.kind)} · {e.label}
              </Copy>
              {e.kind === "taken" &&
                e.scheduled &&
                Date.parse(e.at) - Date.parse(e.scheduled) >
                  config.late * 60000 && <Copy>{w("late")}</Copy>}
              <Copy>
                {new Date(e.at).toLocaleString()}
                {e.seconds != null ? " · " + e.seconds + " " + w("clock") : ""}
              </Copy>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
