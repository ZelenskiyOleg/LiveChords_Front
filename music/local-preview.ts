import type { SongDocument } from "./song-document";

export type SongCard = {
  id: string;
  slug: string;
  version: number;
  title: string;
  language: string;
  artist?: string;
  key?: string;
  bpm?: number;
  meter?: string;
  document: SongDocument;
};

const example: SongCard = {
  id: "35aca406-bbad-454a-9b2a-cccac4fa6f39",
  slug: "svet-v-okne",
  version: 1,
  title: "Свет в окне",
  language: "Русский",
  key: "Am",
  bpm: 84,
  meter: "4/4",
  document: {
    schemaVersion: 1,
    sections: [
      {
        id: "section-verse",
        label: "Куплет",
        lines: [{
          id: "line-verse",
          text: "Све\u0301т в окне",
          chords: [
            { position: 0, symbol: "Am" },
            { position: 5, symbol: "Dm" },
            { position: 5, symbol: "G7" },
          ],
        }],
      },
      {
        id: "section-chorus",
        label: "Припев",
        lines: [{
          id: "line-chorus",
          text: "Снова вместе",
          chords: [{ position: 0, symbol: "C" }, { position: 6, symbol: "G" }],
        }],
      },
    ],
    performanceOrder: [
      { id: "appearance-1", sectionId: "section-verse" },
      { id: "appearance-2", sectionId: "section-chorus" },
      { id: "appearance-3", sectionId: "section-chorus" },
    ],
  },
};

export function localPreviewSong() {
  return process.env.NODE_ENV === "development" && process.env.LIVECHORDS_LOCAL_PREVIEW === "1"
    ? example
    : undefined;
}

export function songPath(song: Pick<SongCard, "id" | "slug">) {
  return `/songs/${encodeURIComponent(song.id)}/${encodeURIComponent(song.slug)}`;
}
