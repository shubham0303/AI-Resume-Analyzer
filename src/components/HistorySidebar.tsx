"use client";

import { Clock, GitCompare, History, Trash2, X } from "lucide-react";
import type { SavedAnalysisEntry } from "@/types/analysis";

interface HistorySidebarProps {
  entries: SavedAnalysisEntry[];
  activeId: string | null;
  compareId: string | null;
  isOpen: boolean;
  onCloseMobile: () => void;
  onSelectEntry: (entry: SavedAnalysisEntry) => void;
  onToggleCompare: (id: string) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
}

function formatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function HistorySidebar({
  entries,
  activeId,
  compareId,
  isOpen,
  onCloseMobile,
  onSelectEntry,
  onToggleCompare,
  onDeleteEntry,
  onClearAll,
}: HistorySidebarProps) {
  return (
    <>
      {isOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <aside
        aria-label="Analysis History"
        className={`fixed inset-y-0 left-0 z-40 flex w-76 shrink-0 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:z-auto lg:w-72 lg:translate-x-0 lg:rounded-2xl lg:border lg:shadow-xs ${
          isOpen ? "translate-x-0" : "-translate-x-full lg:hidden"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Analyses
            </h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              {entries.length}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {entries.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
              aria-label="Close history sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
              <Clock className="mx-auto h-6 w-6 text-slate-300" />
              <p className="mt-2 text-xs font-medium text-slate-600">
                No saved analyses yet
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Completed resume scans appear here so you can revisit or compare scores.
              </p>
            </div>
          ) : (
            entries.map((entry) => {
              const isActive = entry.id === activeId;
              const isCompare = entry.id === compareId;
              const score = entry.result.overallScore;
              const scoreColor =
                score >= 80
                  ? "bg-emerald-50 text-emerald-700"
                  : score >= 60
                    ? "bg-amber-50 text-amber-700"
                    : "bg-rose-50 text-rose-700";

              return (
                <div
                  key={entry.id}
                  className={`group rounded-xl border p-3 transition ${
                    isActive
                      ? "border-indigo-300 bg-indigo-50/50"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectEntry(entry);
                      onCloseMobile();
                    }}
                    className="w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-1 text-xs font-semibold text-slate-900">
                        {entry.title}
                      </p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${scoreColor}`}
                      >
                        {score}
                      </span>
                    </div>

                    <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                      {entry.targetRole || entry.fileName || "General ATS scan"}
                    </p>

                    <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                      <span>{formatTimestamp(entry.createdAt)}</span>
                      <span>
                        {entry.result.mode === "openai" ? "OpenAI" : "Local ATS"}
                      </span>
                    </div>
                  </button>

                  <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
                    {!isActive ? (
                      <button
                        type="button"
                        onClick={() => onToggleCompare(entry.id)}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                          isCompare
                            ? "bg-indigo-600 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        <GitCompare className="h-3 w-3" />
                        {isCompare ? "Comparing" : "Compare"}
                      </button>
                    ) : (
                      <span className="text-[11px] font-medium text-indigo-600">
                        Active
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      aria-label={`Delete ${entry.title}`}
                      className="rounded-md p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </>
  );
}
