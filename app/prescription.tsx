import React, { useRef, useState } from "react";
import { Alert, Image } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import { File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { api } from "../src/api";
import { type Item, type Prescription, type Visit } from "../src/domain";
import { update, useRecovery } from "../src/storage";
import { Screen, Button, Copy, useWords, ask, run } from "../src/ui";

export default function PrescriptionUpload() {
  const { record } = useLocalSearchParams<{ record?: string }>();
  const state = useRecovery();
  const existing = state.prescriptions?.find((entry) => entry.id === record);
  const w = useWords();
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset>();
  const [reading, setReading] = useState(false);
  const busy = useRef(false);
  const uri = existing?.uri || photo?.uri;

  async function pick() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.9,
    });
    if (!result.canceled) setPhoto(result.assets[0]);
  }

  async function prepareDrafts(scan: boolean) {
    if (!uri || busy.current) return;
    busy.current = true;
    setReading(true);
    try {
      const id = existing?.id || randomUUID();
      const original = new File(uri);
      const savedPhoto = existing
        ? original
        : new File(Paths.document, id + original.extension);
      if (!existing) original.copy(savedPhoto);
      let document: Prescription = existing || {
        id,
        uri: savedPhoto.uri,
        text: "",
        date: new Date().toISOString(),
      };
      let items: Item[] = [];
      if (scan) {
        const form = new FormData();
        form.append("image", {
          uri: savedPhoto.uri,
          name: savedPhoto.name,
          type: photo?.mimeType || "image/jpeg",
        } as unknown as Blob);
        try {
          const data = (await api(
            "/prescription?language=" + state.language,
            "POST",
            form,
          )) as {
            segments: Visit["segments"];
            items: Item[];
          };
          document = {
            ...document,
            text: data.segments.map((line) => line.text).join("\n"),
          };
          items = data.items.map((item, index) => ({
            ...item,
            id: id + "/" + index,
            visit: id,
            quote: data.segments[item.source]?.text,
            needsReview: true,
          }));
        } catch {
          Alert.alert(w("prescriptionManualFallback"));
        }
      }
      if (!items.length)
        items = [
          {
            id: id + "/" + randomUUID(),
            visit: id,
            source: 0,
            kind: "medicine",
            action: "add",
            label: "",
            dose: "",
            times: [],
            weekdays: [],
            startDate: "",
            endDate: "",
            instruction: "",
            catalogue: "",
            needsReview: true,
          },
        ];
      update((s) => ({
        ...s,
        prescriptions: [
          document,
          ...(s.prescriptions || []).filter((entry) => entry.id !== id),
        ],
        drafts: [...s.drafts, ...items],
      }));
      router.replace({
        pathname: "/review",
        params: { record: id, origin: "prescription" },
      });
    } finally {
      busy.current = false;
      setReading(false);
    }
  }

  return (
    <Screen title={w("uploadPrescription")}>
      <Copy>{w("prescriptionDirections")}</Copy>
      {uri && (
        <Image
          source={{ uri }}
          accessibilityLabel={w("uploadPrescription")}
          style={{ height: 280, width: "100%" }}
          resizeMode="contain"
        />
      )}
      {!existing && (
        <Button
          label={w("choosePhoto")}
          disabled={reading}
          onPress={() => run(pick)}
        />
      )}
      {uri && (
        <>
          {!existing && (
            <Button
              primary
              label={w(reading ? "processing" : "readPhoto")}
              disabled={reading}
              onPress={() =>
                ask(w("prescriptionConsent"), () =>
                  run(() => prepareDrafts(true)),
                )
              }
            />
          )}
          <Button
            label={w("enterMedicine")}
            disabled={reading}
            onPress={() => run(() => prepareDrafts(false))}
          />
        </>
      )}
    </Screen>
  );
}
