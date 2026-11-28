import assert from "node:assert/strict";
import { test } from "node:test";
import { recordSongView } from "../app/local/account/history/history-data.ts";

test("история поднимает повторный просмотр и хранит максимум сто уникальных песен", () => {
  const history = Array.from({ length: 100 }, (_, index) => String(index));
  assert.deepEqual(recordSongView(history, "7"), ["7", ...history.filter((id) => id !== "7")]);
  assert.deepEqual(recordSongView(history, "new"), ["new", ...history.slice(0, 99)]);
});
