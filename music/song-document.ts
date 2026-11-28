export type SongDocument = {
  schemaVersion: 1;
  sections: SongSection[];
  performanceOrder: { id: string; sectionId: string }[];
};

export type SongSection = {
  id: string;
  label: string;
  lines: SongLine[];
};

export type SongLine = {
  id: string;
  text: string;
  chords: { position: number; symbol: string }[];
};
