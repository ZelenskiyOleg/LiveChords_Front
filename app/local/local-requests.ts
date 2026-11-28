import type { Language } from "../../music/prepare-song.ts";
import type { SongDocument } from "../../music/song-document.ts";
import { reviewRequest, type Decision, type ReviewAction } from "./moderation/review-request.ts";

export type RequestSong = {
  title: string;
  language: Language;
  document: SongDocument;
  key?: string;
};

export type LocalRequest = {
  id: string;
  song: RequestSong;
  decision: Decision;
};

export const statusLabel = { pending: "На рассмотрении", approved: "Одобрена", rejected: "Отклонена" };

export function submitLocalRequest(requests: LocalRequest[], id: string, song: RequestSong): LocalRequest[] {
  if (requests.some((request) => request.id === id)) return requests;
  return [...requests, { id, song: structuredClone(song), decision: { status: "pending" } }];
}

export function decideLocalRequest(requests: LocalRequest[], id: string, action: ReviewAction) {
  const request = requests.find((entry) => entry.id === id);
  if (!request) return { ok: false, message: "Заявка не найдена." } as const;

  const result = reviewRequest(request.decision, action);
  if (!result.ok) return result;
  return {
    ok: true,
    requests: requests.map((entry) => entry.id === id ? { ...entry, decision: result.decision } : entry),
  } as const;
}

export function approvedLocalSong(requests: LocalRequest[], id: string) {
  return requests.find((request) => request.id === id && request.decision.status === "approved")?.song;
}
