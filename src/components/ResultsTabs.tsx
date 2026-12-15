"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardCopy,
  FileDiff,
  GitCompare,
  Layers,
  Sparkles,
  Tag,
  XCircle,
} from "lucide-react";
import { ScoreGauge } from "@/components/ScoreGauge";
import type { ResumeAnalysisResult, SavedAnalysisEntry } from "@/types/analysis";

type ResultTab = "overview" | "keywords" | "sections" | "rewrites";

interface ResultsTabsProps {
  result: ResumeAnalysisResult;
  resumeText: string;
  compareEntry: SavedAnalysisEntry | null;
  onClearCompare: () => void;
  onApplyRewrite: (original: string, improved: string) => void;
  onCopyReport: () => void;
  copiedKey: number | "report" | null;
  onCopyText: (text: string, key: number) => void;
}

function DeltaPill({ current, previous, suffix = "" }: { current: number; previous: number; suffix?: string }) {
  const diff = current - previous;
  if (diff === 0) {
    return (
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
        0{suffix}
      </span>
    );
  }
  const positive = diff > 0;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        positive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
      }`}
    >
      {positive ? `+${diff}` : diff}
      {suffix}
    </span>
  );
}

export function ResultsTabs({
  result,
  resumeText,
  compareEntry,
  onClearCompare,
  onApplyRewrite,
  onCopyReport,
  copiedKey,
  onCopyText,
}: ResultsTabsProps) {
  const [activeTab, setActiveTab] = useState<ResultTab>("overview");
  const [appliedOriginals, setAppliedOriginals] = useState<Record<string, boolean>>({});

  const tabs: Array<{ id: ResultTab; label: string; icon: typeof BarChart3; badge?: number }> = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    {
      id: "keywords",
      label: "Keywords",
      icon: Tag,
      badge: result.keywords.missing.length || undefined,
    },
    { id: "sections", label: "Sections", icon: Layers, badge: result.sections.length },
    {
      id: "rewrites",
      label: "Bullet Rewrites",
      icon: FileDiff,
      badge: result.bulletRewrites.length,
    },
  ];

  const resumeLines = resumeText.split(/\r?\n/);

  return (
    <div className="space-y-4">
      {/* Mode + Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              result.mode === "openai"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {result.mode === "openai"
              ? `OpenAI (${result.model ?? "gpt-4o-mini"})`
              : "Local ATS Analyzer"}
          </span>
          {result.fallbackReason && (
            <span className="text-xs text-slate-500">{result.fallbackReason}</span>
          )}
        </div>

        <button
          type="button"
          onClick={onCopyReport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
        >
          {copiedKey === "report" ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              Copied Report
            </>
          ) : (
            <>
              <ClipboardCopy className="h-3.5 w-3.5" />
              Copy Markdown Report
            </>
          )}
        </button>
      </div>

      {/* History Comparison Banner */}
      {compareEntry && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-5 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-900">
              <GitCompare className="h-4 w-4 text-indigo-600" />
              Comparing vs. {compareEntry.title} ({compareEntry.result.overallScore}/100)
            </span>
            <div className="flex items-center gap-2">
              <span className="text-slate-600">Overall:</span>
              <DeltaPill
                current={result.overallScore}
                previous={compareEntry.result.overallScore}
                suffix=" pts"
              />
              <span className="text-slate-600">ATS:</span>
              <DeltaPill
                current={result.atsCompatibilityScore}
                previous={compareEntry.result.atsCompatibilityScore}
                suffix="%"
              />
              {result.jobMatchScore !== null &&
                compareEntry.result.jobMatchScore !== null && (
                  <>
                    <span className="text-slate-600">Match:</span>
                    <DeltaPill
                      current={result.jobMatchScore}
                      previous={compareEntry.result.jobMatchScore}
                      suffix="%"
                    />
                  </>
                )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClearCompare}
            className="font-medium text-indigo-700 hover:underline"
          >
            Stop Comparing
          </button>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition sm:text-sm ${
                active
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-around gap-6 border-b border-slate-100 pb-6">
              <ScoreGauge score={result.overallScore} label="Overall Score" />
              <ScoreGauge
                score={result.atsCompatibilityScore}
                label="ATS Readability"
              />
              {result.jobMatchScore !== null ? (
                <ScoreGauge score={result.jobMatchScore} label="Job Match" />
              ) : (
                <div className="flex w-28 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 px-3 py-5 text-center">
                  <span className="text-xs font-semibold text-slate-500">
                    Job Match
                  </span>
                  <span className="mt-1 text-[11px] text-slate-400">
                    Add a JD in Step 2 to score
                  </span>
                </div>
              )}
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-700">
              {result.executiveSummary}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3 text-center">
              <div>
                <p className="text-base font-bold text-slate-900">
                  {result.metadata.wordCount}
                </p>
                <p className="text-[11px] text-slate-500">Words</p>
              </div>
              <div>
                <p className="text-base font-bold text-slate-900">
                  {result.metadata.bulletCount}
                </p>
                <p className="text-[11px] text-slate-500">Bullet Points</p>
              </div>
              <div>
                <p className="text-base font-bold text-slate-900">
                  {result.metadata.quantifiedBulletCount}
                </p>
                <p className="text-[11px] text-slate-500">Quantified Bullets</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h3 className="mb-4 text-sm font-semibold text-slate-900">
                Score Breakdown
              </h3>
              <div className="space-y-4">
                {result.scoreBreakdown.map((cat) => {
                  const pct = Math.round((cat.score / cat.maxScore) * 100);
                  return (
                    <div key={cat.name}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">
                          {cat.name}
                        </span>
                        <span className="font-semibold text-slate-700">
                          {cat.score} / {cat.maxScore}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            pct >= 75
                              ? "bg-emerald-500"
                              : pct >= 55
                                ? "bg-amber-500"
                                : "bg-rose-500"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{cat.summary}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h3 className="mb-4 text-sm font-semibold text-slate-900">
                Priority Action Plan
              </h3>
              <ol className="space-y-3 text-sm text-slate-700">
                {result.actionPlan.map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                      {i + 1}
                    </span>
                    <span className="text-xs leading-relaxed sm:text-sm">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Keywords */}
      {activeTab === "keywords" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                Matched Keywords ({result.keywords.matched.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {result.keywords.matched.length > 0 ? (
                  result.keywords.matched.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800"
                    >
                      {kw}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">
                    No matched keywords detected.
                  </span>
                )}
              </div>
            </div>

            <div>
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-rose-700">
                Missing from Resume ({result.keywords.missing.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {result.keywords.missing.length > 0 ? (
                  result.keywords.missing.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full bg-rose-50 px-3 py-1 text-xs font-medium text-rose-800"
                    >
                      {kw}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">
                    {result.metadata.hasJobDescription
                      ? "Strong coverage — no major missing keywords flagged."
                      : "Add a job description in Step 2 to identify missing target skills."}
                  </span>
                )}
              </div>
            </div>
          </div>

          {result.keywords.recommendedAdditions.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-5">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                Recommended Terms to Highlight
              </p>
              <div className="flex flex-wrap gap-2">
                {result.keywords.recommendedAdditions.map((term) => (
                  <span
                    key={term}
                    className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-800"
                  >
                    + {term}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Sections */}
      {activeTab === "sections" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {result.sections.map((sec) => {
            const badgeStyle =
              sec.status === "strong"
                ? "bg-emerald-50 text-emerald-700"
                : sec.status === "needs-work"
                  ? "bg-amber-50 text-amber-700"
                  : "bg-rose-50 text-rose-700";

            const Icon =
              sec.status === "strong"
                ? CheckCircle2
                : sec.status === "needs-work"
                  ? AlertCircle
                  : XCircle;

            return (
              <div
                key={sec.section}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900">
                    {sec.section}
                  </h4>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeStyle}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {sec.score}/100
                  </span>
                </div>

                {sec.strengths.length > 0 && (
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {sec.strengths.map((s, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="font-bold text-emerald-600">+</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {sec.improvements.length > 0 && (
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                    {sec.improvements.map((imp, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="font-bold text-amber-600">&rarr;</span>
                        <span>{imp}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: Side-by-Side Resume vs. Rewrites Comparison */}
      {activeTab === "rewrites" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Left: Current Resume Preview with Highlighted Matches */}
          <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Your Resume (Live Comparison)
              </h3>
              <p className="text-[11px] text-slate-500">
                Highlighted lines match bullets with suggested rewrites on the right.
              </p>
            </div>
            <div className="max-h-[540px] space-y-1 overflow-y-auto p-4 font-mono text-[11px] leading-relaxed text-slate-700">
              {resumeLines.map((line, idx) => {
                const isRewriteTarget = result.bulletRewrites.some(
                  (r) =>
                    r.original &&
                    line.toLowerCase().includes(r.original.toLowerCase().slice(0, 32)),
                );
                const isAppliedLine = result.bulletRewrites.some(
                  (r) =>
                    appliedOriginals[r.original] &&
                    line.toLowerCase().includes(r.improved.toLowerCase().slice(0, 32)),
                );

                return (
                  <div
                    key={idx}
                    className={`rounded px-2 py-0.5 whitespace-pre-wrap ${
                      isAppliedLine
                        ? "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200"
                        : isRewriteTarget
                          ? "bg-amber-50 text-amber-950 ring-1 ring-amber-200"
                          : ""
                    }`}
                  >
                    {line || "\u00A0"}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Bullet Rewrite Cards */}
          <div className="space-y-4">
            {result.bulletRewrites.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                No weak bullets flagged for rewrite in this scan.
              </div>
            ) : (
              result.bulletRewrites.map((item, idx) => {
                const isApplied = Boolean(appliedOriginals[item.original]);
                return (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
                        {item.section}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onCopyText(item.improved, idx)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                        >
                          {copiedKey === idx ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <ClipboardCopy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={isApplied}
                          onClick={() => {
                            onApplyRewrite(item.original, item.improved);
                            setAppliedOriginals((prev) => ({
                              ...prev,
                              [item.original]: true,
                            }));
                          }}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                            isApplied
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-indigo-600 text-white hover:bg-indigo-700"
                          }`}
                        >
                          {isApplied ? (
                            <>
                              <Check className="h-3 w-3" />
                              Applied
                            </>
                          ) : (
                            <>
                              Apply to Resume
                              <ArrowRight className="h-3 w-3" />
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="rounded-lg bg-rose-50/70 p-2.5 text-slate-700">
                        <span className="font-semibold text-rose-700">
                          Original:{" "}
                        </span>
                        {item.original}
                      </div>
                      <div className="rounded-lg bg-emerald-50/70 p-2.5 text-slate-800">
                        <span className="font-semibold text-emerald-700">
                          Improved:{" "}
                        </span>
                        {item.improved}
                      </div>
                    </div>

                    {item.reason && (
                      <p className="mt-2 text-[11px] text-slate-500">
                        {item.reason}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
