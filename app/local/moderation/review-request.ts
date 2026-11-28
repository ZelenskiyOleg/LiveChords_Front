export type Decision =
  | { status: "pending" }
  | { status: "approved" }
  | { status: "rejected"; reason: string };

export type ReviewAction = { kind: "approve" } | { kind: "reject"; reason: string };

export function reviewRequest(
  current: Decision,
  action: ReviewAction,
): { ok: true; decision: Decision } | { ok: false; message: string } {
  if (current.status !== "pending") return { ok: false, message: "Решение по заявке уже принято." };
  if (action.kind === "approve") return { ok: true, decision: { status: "approved" } };

  const reason = action.reason.trim();
  if (!reason) return { ok: false, message: "Укажите причину отклонения." };
  return { ok: true, decision: { status: "rejected", reason } };
}
