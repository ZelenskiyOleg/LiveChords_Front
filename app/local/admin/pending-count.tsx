"use client";

import { useRequestWorkspace } from "../request-workspace";

export function PendingCount() {
  const { requests } = useRequestWorkspace();
  return <strong>{requests.filter(({ decision }) => decision.status === "pending").length}</strong>;
}
