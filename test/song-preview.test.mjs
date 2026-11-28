import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareSong } from "../music/prepare-song.ts";

test("предпросмотр использует границы графем и сохраняет порядок повторов", () => {
  const result = prepareSong({
    title: " Новая песня ",
    language: " русский ",
    sections: [{
      id: "chorus",
      label: "Припев",
      lines: [{ id: "line", source: "[Am]Све́т [Dm][G7]в окне" }],
    }],
    performanceOrder: [{ id: "first", sectionId: "chorus" }, { id: "repeat", sectionId: "chorus" }],
  }, [{ id: "ru", name: "Русский" }]);

  assert.deepEqual(result, {
    ok: true,
    title: "Новая песня",
    language: { id: "ru", name: "Русский" },
    document: {
      schemaVersion: 1,
      sections: [{
        id: "chorus",
        label: "Припев",
        lines: [{
          id: "line",
          text: "Све́т в окне",
          chords: [
            { position: 0, symbol: "Am" },
            { position: 5, symbol: "Dm" },
            { position: 5, symbol: "G7" },
          ],
        }],
      }],
      performanceOrder: [{ id: "first", sectionId: "chorus" }, { id: "repeat", sectionId: "chorus" }],
    },
  });
});

test("предпросмотр отклоняет аккорд внутри графемы и материал вне порядка исполнения", () => {
  const result = prepareSong({
    title: "Песня",
    language: "Русский",
    sections: [
      { id: "verse", label: "Куплет", lines: [{ id: "broken", source: "е[Am]\u0301" }] },
      { id: "unused", label: "Припев", lines: [{ id: "unused-line", source: "[C]Текст" }] },
    ],
    performanceOrder: [{ id: "first", sectionId: "verse" }],
  }, [{ id: "ru", name: "Русский" }]);

  assert.equal(result.ok, false);
  assert.deepEqual(result.issues.map(({ field }) => field), ["broken", "music"]);
});
