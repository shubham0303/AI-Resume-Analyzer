import type { SavedAnalysisEntry } from "@/types/analysis";

const STORAGE_KEY = "ai_resume_analyzer_history_v1";
const MAX_HISTORY_ITEMS = 12;

export function loadAnalysisHistory(): SavedAnalysisEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedAnalysisEntry =>
        Boolean(item && typeof item.id === "string" && item.result),
    );
  } catch {
    return [];
  }
}

export function saveAnalysisHistory(entries: SavedAnalysisEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_HISTORY_ITEMS)),
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}
