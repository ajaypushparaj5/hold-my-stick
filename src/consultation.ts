import { api } from "./api";
import { update } from "./storage";
import { type Item, type State, type Visit } from "./domain";

export async function processConsultation(
  visit: Visit,
  language: State["language"],
) {
  const body = new FormData();
  body.append("audio", {
    uri: visit.uri,
    name: visit.id + ".m4a",
    type: "audio/mp4",
  } as unknown as Blob);
  const data = (await api("/visit?language=" + language, "POST", body)) as {
    segments: Visit["segments"];
    summary: string;
    items: Item[];
    extractionFailed?: boolean;
  };
  const drafts = data.items.map((item, index) => ({
    ...item,
    id: visit.id + "/" + index,
    visit: visit.id,
    quote: data.segments[item.source]?.text,
    needsReview: true,
  }));
  update((s) =>
    s.visits.some((v) => v.id === visit.id && !v.processed)
      ? {
          ...s,
          visits: s.visits.map((v) =>
            v.id === visit.id
              ? {
                  ...v,
                  summary: data.summary,
                  segments: data.segments,
                  processed: !data.extractionFailed,
                }
              : v,
          ),
          drafts: [...s.drafts, ...drafts],
        }
      : s,
  );
  return { count: drafts.length, extractionFailed: !!data.extractionFailed };
}
