import assert from "node:assert/strict";
import { test } from "node:test";
import { submitLocalRequest, decideLocalRequest, approvedLocalSong } from "../app/local/local-requests.ts";

test("модерация получает снимок отправленной песни и меняет только выбранную заявку", () => {
  const song = {
    title: "Свет",
    language: { id: "ru", name: "Русский" },
    document: { schemaVersion: 1, sections: [], performanceOrder: [] },
  };
  const submitted = submitLocalRequest([], "first", song);
  song.language.name = "Другой язык";
  song.document.performanceOrder.push({ id: "new", sectionId: "section" });
  const queue = submitLocalRequest(submitted, "second", song);

  const result = decideLocalRequest(queue, "first", { kind: "reject", reason: "Уточните текст." });
  assert.equal(result.ok, true);
  assert.deepEqual(result.requests.map(({ id, decision }) => [id, decision]), [
    ["first", { status: "rejected", reason: "Уточните текст." }],
    ["second", { status: "pending" }],
  ]);
  assert.deepEqual(result.requests[0].song.language, { id: "ru", name: "Русский" });
  assert.deepEqual(result.requests[0].song.document.performanceOrder, []);
});

test("предпросмотр публикации доступен только для одобренного снимка", () => {
  const song = {
    title: "Вечер",
    language: { id: "ru", name: "Русский" },
    document: { schemaVersion: 1, sections: [], performanceOrder: [] },
  };
  const open = submitLocalRequest([], "song", song);
  const rejected = decideLocalRequest(open, "song", { kind: "reject", reason: "Уточните текст." });
  const approved = decideLocalRequest(open, "song", { kind: "approve" });
  assert.equal(approvedLocalSong(open, "song"), undefined);
  assert.equal(approvedLocalSong(rejected.requests, "song"), undefined);
  assert.equal(approvedLocalSong(approved.requests, "missing"), undefined);
  assert.deepEqual(approvedLocalSong(approved.requests, "song"), song);
});
