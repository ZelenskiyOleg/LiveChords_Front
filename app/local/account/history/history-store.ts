import { recordSongView } from "./history-data";

const storageKey = "livechords:local-history";
const changed = "livechords:local-history-changed";

export const emptyHistory = () => "[]";

export function historySnapshot() {
  try {
    return sessionStorage.getItem(storageKey) ?? emptyHistory();
  } catch {
    return emptyHistory();
  }
}

export function historyIds(snapshot: string) {
  try {
    const value: unknown = JSON.parse(snapshot);
    if (Array.isArray(value)) return value.filter((id): id is string => typeof id === "string");
  } catch {
    // The local history can be rebuilt from subsequent views.
  }
  return [];
}

export function subscribeToHistory(callback: () => void) {
  window.addEventListener(changed, callback);
  return () => window.removeEventListener(changed, callback);
}

function saveHistory(ids: string[]) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(ids));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(changed));
  return true;
}

export function clearHistory() {
  return saveHistory([]);
}

export function markSongViewed(id: string) {
  saveHistory(recordSongView(historyIds(historySnapshot()), id));
}
