"use client";

import { useEffect } from "react";
import { markSongViewed } from "./history-store";

export function TrackSongView({ id }: { id: string }) {
  useEffect(() => {
    if (document.visibilityState === "visible") {
      markSongViewed(id);
      return;
    }

    function onVisible() {
      if (document.visibilityState !== "visible") return;
      markSongViewed(id);
      document.removeEventListener("visibilitychange", onVisible);
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [id]);

  return null;
}
