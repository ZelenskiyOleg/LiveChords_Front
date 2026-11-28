import assert from "node:assert/strict";
import { test } from "node:test";
import { reviewRequest } from "../app/local/moderation/review-request.ts";

test("отклонение требует видимую автору причину", () => {
  const open = { status: "pending" };
  assert.deepEqual(reviewRequest(open, { kind: "reject", reason: "  " }), {
    ok: false, message: "Укажите причину отклонения.",
  });
  assert.deepEqual(reviewRequest(open, { kind: "reject", reason: "  Уточните текст. " }), {
    ok: true, decision: { status: "rejected", reason: "Уточните текст." },
  });
});

test("после одобрения повторное решение недоступно", () => {
  const approved = reviewRequest({ status: "pending" }, { kind: "approve" });
  assert.deepEqual(approved, { ok: true, decision: { status: "approved" } });
  assert.deepEqual(reviewRequest(approved.decision, { kind: "reject", reason: "Уточните текст." }), {
    ok: false, message: "Решение по заявке уже принято.",
  });
});
