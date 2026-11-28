"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { decideLocalRequest, submitLocalRequest, type LocalRequest, type RequestSong } from "./local-requests";
import type { ReviewAction } from "./moderation/review-request";

type Workspace = {
  requests: LocalRequest[];
  submit: (song: RequestSong) => void;
  decide: (id: string, action: ReviewAction) => string | undefined;
};

const WorkspaceContext = createContext<Workspace | null>(null);

export function RequestWorkspace({ example, children }: { example: LocalRequest; children: ReactNode }) {
  const [requests, setRequests] = useState([example]);

  function submit(song: RequestSong) {
    const id = crypto.randomUUID();
    setRequests((current) => submitLocalRequest(current, id, song));
  }

  function decide(id: string, action: ReviewAction) {
    const result = decideLocalRequest(requests, id, action);
    if (!result.ok) return result.message;
    setRequests(result.requests);
  }

  return <WorkspaceContext.Provider value={{ requests, submit, decide }}>{children}</WorkspaceContext.Provider>;
}

export function useRequestWorkspace() {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw new Error("Local request workspace is required.");
  return workspace;
}
