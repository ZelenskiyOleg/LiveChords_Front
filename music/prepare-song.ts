import type { SongDocument, SongLine } from "./song-document.ts";

export type Language = { id: string; name: string };
export type SongInput = {
  title: string;
  language: string;
  sections: { id: string; label: string; lines: { id: string; source: string }[] }[];
  performanceOrder: SongDocument["performanceOrder"];
};

type Preview = { ok: true; title: string; language: Language; document: SongDocument };
type Issues = { ok: false; issues: { field: string; message: string }[] };

const segmenter = new Intl.Segmenter("ru", { granularity: "grapheme" });

function readLine(input: { id: string; source: string }): SongLine | undefined {
  let text = "";
  const tokens: { offset: number; symbol: string }[] = [];
  for (const [token, chord] of input.source.matchAll(/\[([^\[\]\s]+)\]|[^\[\]]+|[\[\]]/gu)) {
    if (chord !== undefined) tokens.push({ offset: text.length, symbol: chord });
    else if (token === "[" || token === "]") return undefined;
    else text += token;
  }

  const boundaries = new Map<number, number>();
  let position = 0;
  for (const { index } of segmenter.segment(text)) boundaries.set(index, position++);
  boundaries.set(text.length, position);

  const chords: SongLine["chords"] = [];
  for (const { offset, symbol } of tokens) {
    const position = boundaries.get(offset);
    if (position === undefined) return undefined;
    chords.push({ position, symbol });
  }
  return { id: input.id, text, chords };
}

export function prepareSong(input: SongInput, languages: readonly Language[]): Preview | Issues {
  const issues: Issues["issues"] = [];
  const title = input.title.trim();
  const normalize = (value: string) => value.trim().toLocaleLowerCase("ru");
  const language = languages.find(({ name }) => normalize(name) === normalize(input.language));

  if (!title) issues.push({ field: "title", message: "Укажите название песни." });
  if (!language) issues.push({ field: "language", message: "Выберите язык из списка." });

  const sections = input.sections.map(({ id, label, lines }, sectionIndex) => ({
    id,
    label: label.trim(),
    lines: lines.flatMap((inputLine, lineIndex) => {
      const line = readLine(inputLine);
      if (line) return [line];
      issues.push({
        field: inputLine.id,
        message: "Секция " + (sectionIndex + 1) + ", строка " + (lineIndex + 1)
          + ". Поставьте аккорд в квадратных скобках на границе символа.",
      });
      return [];
    }),
  }));

  for (const [index, section] of sections.entries()) {
    if (!section.label) issues.push({ field: section.id, message: "Укажите название секции " + (index + 1) + "." });
  }

  const performed = new Set(input.performanceOrder.map(({ sectionId }) => sectionId));
  const hasMusic = sections.some(({ id, lines }) => performed.has(id)
    && lines.some(({ text, chords }) => text.trim() || chords.length));
  if (!hasMusic) issues.push({ field: "music", message: "Добавьте текст или аккорды в порядок исполнения." });

  if (issues.length || !language) return { ok: false, issues };
  return { ok: true, title, language, document: { schemaVersion: 1, sections, performanceOrder: input.performanceOrder } };
}
