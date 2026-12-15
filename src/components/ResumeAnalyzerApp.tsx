"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  History,
  KeyRound,
  Loader2,
  RotateCcw,
  Sparkles,
  Target,
  Upload,
  Wand2,
} from "lucide-react";
import { HistorySidebar } from "@/components/HistorySidebar";
import { ResultsTabs } from "@/components/ResultsTabs";
import { loadAnalysisHistory, saveAnalysisHistory } from "@/lib/history";
import type {
  ExtractedResume,
  ResumeAnalysisResult,
  SavedAnalysisEntry,
} from "@/types/analysis";

type WizardStep = 1 | 2 | 3;

const SAMPLE_RESUME = `Jordan Rivera
jordan.rivera@example.com | (555) 234-5678 | linkedin.com/in/jordanrivera | github.com/jrivera

SUMMARY
Full-Stack Software Engineer with 4+ years of experience building web applications with TypeScript, React, Next.js, and Node.js.

EXPERIENCE
Senior Software Engineer — Nimbus Cloud (2023 – Present)
- Architected multi-tenant analytics dashboard in Next.js and TypeScript serving 45,000+ monthly active users.
- Reduced API p95 latency by 38% by introducing Redis caching and optimizing PostgreSQL queries.
- Responsible for mentoring 3 junior engineers and reviewing pull requests across frontend services.

Software Engineer — Pulse Commerce (2021 – 2023)
- Worked on checkout microservices using Node.js, Express, and Stripe webhooks.
- Built automated Playwright and Jest test suites covering critical payment flows.
- Helped with migrating legacy CSS styles to Tailwind CSS across 20+ product pages.

SKILLS
TypeScript, JavaScript, React, Next.js, Node.js, PostgreSQL, Redis, Docker, Tailwind CSS, GitHub Actions, Jest, Playwright

EDUCATION
B.S. in Computer Science — University of Washington (2021)`;

const SAMPLE_JD = `We are seeking a Senior Full-Stack Engineer to join our Product Platform team.
Requirements:
- 4+ years of experience with TypeScript, React, and Next.js
- Strong backend experience with Node.js, PostgreSQL, and REST APIs
- Experience with AWS, Docker, CI/CD (GitHub Actions), and automated testing (Playwright/Jest)
- Familiarity with LLM integrations (OpenAI API), observability, and system design
- Proven track record of improving latency, reliability, and mentoring engineers`;

function formatAnalysisAsMarkdown(result: ResumeAnalysisResult): string {
  const lines: string[] = [
    `# Resume Analysis Report`,
    `- **Mode:** ${result.mode === "openai" ? `OpenAI (${result.model ?? "gpt-4o-mini"})` : "Local ATS Analyzer"}`,
    `- **Overall Score:** ${result.overallScore}/100`,
    `- **ATS Compatibility:** ${result.atsCompatibilityScore}/100`,
    ...(result.jobMatchScore !== null
      ? [`- **Job Match Score:** ${result.jobMatchScore}/100`]
      : []),
    ``,
    `## Executive Summary`,
    result.executiveSummary,
    ``,
    `## Score Breakdown`,
    ...result.scoreBreakdown.map(
      (b) => `- **${b.name}:** ${b.score}/${b.maxScore} — ${b.summary}`,
    ),
    ``,
    `## Keywords`,
    `- **Matched:** ${result.keywords.matched.join(", ") || "None"}`,
    `- **Missing:** ${result.keywords.missing.join(", ") || "None"}`,
    ``,
    `## Bullet Rewrites`,
    ...result.bulletRewrites.flatMap((r, i) => [
      `### ${i + 1}. ${r.section}`,
      `- **Original:** ${r.original}`,
      `- **Improved:** ${r.improved}`,
      `- **Why:** ${r.reason}`,
      ``,
    ]),
    `## Priority Action Plan`,
    ...result.actionPlan.map((step, i) => `${i + 1}. ${step}`),
  ];
  return lines.join("\n");
}

function inferTitle(resumeText: string, targetRole: string, fileName?: string): string {
  if (targetRole.trim()) return targetRole.trim();
  const firstLine = resumeText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.length > 0 && l.length < 48);
  if (firstLine) return firstLine;
  return fileName || "Resume Analysis";
}

export function ResumeAnalyzerApp() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<WizardStep>(1);
  const [showHistory, setShowHistory] = useState(true);

  const [resumeText, setResumeText] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("gpt-4o-mini");
  const [forceLocal, setForceLocal] = useState(false);

  const [uploadedMeta, setUploadedMeta] = useState<Omit<ExtractedResume, "text"> | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [result, setResult] = useState<ResumeAnalysisResult | null>(null);
  const [history, setHistory] = useState<SavedAnalysisEntry[]>([]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [compareHistoryId, setCompareHistoryId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<number | "report" | null>(null);

  useEffect(() => {
    setHistory(loadAnalysisHistory());
  }, []);

  const wordCount = resumeText.trim() ? resumeText.trim().split(/\s+/).length : 0;
  const canProceedToStep2 = resumeText.trim().length >= 30;
  const compareEntry =
    history.find((entry) => entry.id === compareHistoryId) ?? null;

  async function handleFileUpload(file: File) {
    setErrorMsg(null);
    setIsParsing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/parse", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to extract text from file.");
      }

      const extracted = data as ExtractedResume;
      setResumeText(extracted.text);
      setUploadedMeta({
        fileName: extracted.fileName,
        fileType: extracted.fileType,
        wordCount: extracted.wordCount,
        pageCount: extracted.pageCount,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not parse file.");
    } finally {
      setIsParsing(false);
    }
  }

  async function handleAnalyze() {
    setErrorMsg(null);
    if (!canProceedToStep2) {
      setErrorMsg(
        "Please upload a resume file or paste at least 30 characters of resume text.",
      );
      setStep(1);
      return;
    }

    setIsAnalyzing(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText,
          jobDescription,
          targetRole,
          apiKey: apiKey.trim() || undefined,
          model,
          forceLocal,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Analysis failed.");
      }

      const analysis = data as ResumeAnalysisResult;
      const newEntry: SavedAnalysisEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        title: inferTitle(resumeText, targetRole, uploadedMeta?.fileName),
        targetRole: targetRole.trim(),
        fileName: uploadedMeta?.fileName,
        resumeText,
        jobDescription,
        result: analysis,
      };

      const nextHistory = [newEntry, ...history].slice(0, 12);
      setHistory(nextHistory);
      saveAnalysisHistory(nextHistory);
      setActiveHistoryId(newEntry.id);
      setResult(analysis);
      setStep(3);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unexpected error analyzing resume.",
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleLoadSample() {
    setErrorMsg(null);
    setResumeText(SAMPLE_RESUME);
    setTargetRole("Senior Full-Stack Engineer");
    setJobDescription(SAMPLE_JD);
    setUploadedMeta({
      fileName: "sample-resume.txt",
      fileType: "txt",
      wordCount: SAMPLE_RESUME.split(/\s+/).length,
    });
    setStep(2);
  }

  function handleReset() {
    setErrorMsg(null);
    setResumeText("");
    setTargetRole("");
    setJobDescription("");
    setUploadedMeta(null);
    setResult(null);
    setActiveHistoryId(null);
    setCompareHistoryId(null);
    setStep(1);
  }

  function handleSelectHistoryEntry(entry: SavedAnalysisEntry) {
    setErrorMsg(null);
    setResumeText(entry.resumeText);
    setTargetRole(entry.targetRole);
    setJobDescription(entry.jobDescription);
    setUploadedMeta(
      entry.fileName
        ? {
            fileName: entry.fileName,
            fileType: "txt",
            wordCount: entry.resumeText.trim().split(/\s+/).length,
          }
        : null,
    );
    setResult(entry.result);
    setActiveHistoryId(entry.id);
    if (compareHistoryId === entry.id) {
      setCompareHistoryId(null);
    }
    setStep(3);
  }

  function handleDeleteHistoryEntry(id: string) {
    const next = history.filter((item) => item.id !== id);
    setHistory(next);
    saveAnalysisHistory(next);
    if (activeHistoryId === id) setActiveHistoryId(null);
    if (compareHistoryId === id) setCompareHistoryId(null);
  }

  function handleClearHistory() {
    setHistory([]);
    saveAnalysisHistory([]);
    setActiveHistoryId(null);
    setCompareHistoryId(null);
  }

  function handleApplyRewrite(original: string, improved: string) {
    setResumeText((prev) => {
      if (prev.includes(original)) {
        return prev.replace(original, improved);
      }
      return prev;
    });
  }

  async function copyText(text: string, key: number | "report") {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  }

  const wizardSteps: Array<{ num: WizardStep; title: string; subtitle: string }> = [
    { num: 1, title: "Upload Resume", subtitle: "PDF, DOCX, or paste" },
    { num: 2, title: "Target Role & AI", subtitle: "JD & engine options" },
    { num: 3, title: "Analysis Results", subtitle: "Tabs & rewrites" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <History className="h-4 w-4 text-indigo-600" />
            <span className="hidden sm:inline">History</span>
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
              {history.length}
            </span>
          </button>

          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              AI Resume Analyzer
            </h1>
            <p className="text-xs text-slate-500">
              Step-by-step ATS audit, keyword matching &amp; bullet rewrite studio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <Wand2 className="h-3.5 w-3.5 text-indigo-600" />
            Load Sample
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
            New Scan
          </button>
        </div>
      </header>

      <div className="flex items-start gap-6">
        {/* Collapsible History Sidebar */}
        <HistorySidebar
          entries={history}
          activeId={activeHistoryId}
          compareId={compareHistoryId}
          isOpen={showHistory}
          onCloseMobile={() => setShowHistory(false)}
          onSelectEntry={handleSelectHistoryEntry}
          onToggleCompare={(id) =>
            setCompareHistoryId((prev) => (prev === id ? null : id))
          }
          onDeleteEntry={handleDeleteHistoryEntry}
          onClearAll={handleClearHistory}
        />

        {/* Compact Single-Column Step-by-Step Wizard */}
        <div className="min-w-0 flex-1">
          <div className="mx-auto max-w-4xl space-y-5">
            {/* Stepper Header */}
            <nav
              aria-label="Wizard Progress"
              className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs"
            >
              {wizardSteps.map((item) => {
                const isCurrent = step === item.num;
                const isCompleted =
                  (item.num === 1 && canProceedToStep2 && step > 1) ||
                  (item.num === 2 && result !== null && step === 3);
                const isUnlocked =
                  item.num === 1 ||
                  (item.num === 2 && canProceedToStep2) ||
                  (item.num === 3 && result !== null);

                return (
                  <button
                    key={item.num}
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => {
                      if (isUnlocked) setStep(item.num);
                    }}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition ${
                      isCurrent
                        ? "bg-indigo-600 text-white shadow-xs"
                        : isUnlocked
                          ? "hover:bg-slate-50"
                          : "cursor-not-allowed opacity-50"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        isCurrent
                          ? "bg-white/20 text-white"
                          : isCompleted
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {isCompleted ? <Check className="h-3.5 w-3.5" /> : item.num}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold sm:text-sm">
                        {item.title}
                      </p>
                      <p
                        className={`hidden truncate text-[11px] sm:block ${
                          isCurrent ? "text-indigo-100" : "text-slate-400"
                        }`}
                      >
                        {item.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </nav>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* STEP 1: Upload or Paste Resume */}
            {step === 1 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Step 1: Upload or Paste Your Resume
                    </h2>
                    <p className="text-xs text-slate-500">
                      Upload a PDF, DOCX, or TXT file, or paste your resume text below.
                    </p>
                  </div>
                  {uploadedMeta && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                      <FileText className="h-3.5 w-3.5" />
                      {uploadedMeta.fileName} ({uploadedMeta.wordCount} words
                      {uploadedMeta.pageCount ? `, ${uploadedMeta.pageCount}p` : ""})
                    </span>
                  )}
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const dropped = e.dataTransfer.files?.[0];
                    if (dropped) void handleFileUpload(dropped);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
                    isDragging
                      ? "border-indigo-500 bg-indigo-50/70"
                      : "border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/30"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                    className="hidden"
                    onChange={(e) => {
                      const chosen = e.target.files?.[0];
                      if (chosen) void handleFileUpload(chosen);
                      e.target.value = "";
                    }}
                  />
                  {isParsing ? (
                    <>
                      <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
                      <p className="mt-2 text-sm font-medium text-slate-700">
                        Extracting text from resume...
                      </p>
                    </>
                  ) : (
                    <>
                      <Upload className="h-7 w-7 text-indigo-600" />
                      <p className="mt-2 text-sm font-medium text-slate-800">
                        Click to upload or drag &amp; drop
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Supports PDF, DOCX, TXT, MD (up to 10 MB)
                      </p>
                    </>
                  )}
                </div>

                <label className="mt-4 block">
                  <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600">
                    <span>Resume Text (editable)</span>
                    <span>{wordCount} words</span>
                  </span>
                  <textarea
                    rows={11}
                    value={resumeText}
                    onChange={(e) => setResumeText(e.target.value)}
                    placeholder="Paste your resume text here or upload a file above..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </label>

                <div className="mt-5 flex items-center justify-end">
                  <button
                    type="button"
                    disabled={!canProceedToStep2 || isParsing}
                    onClick={() => {
                      setErrorMsg(null);
                      setStep(2);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next: Target Role &amp; JD
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </section>
            )}

            {/* STEP 2: Target Role, JD & AI Settings */}
            {step === 2 && (
              <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                      <Target className="h-4 w-4 text-indigo-600" />
                      Step 2: Target Role, Job Description &amp; AI Engine
                    </h2>
                    <p className="text-xs text-slate-500">
                      Add a target role and job description for ATS keyword matching.
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                    Resume ready ({wordCount} words)
                  </span>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Target Role (optional)
                  </span>
                  <input
                    type="text"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g. Senior Full-Stack Engineer"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Job Description (recommended)
                  </span>
                  <textarea
                    rows={7}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Paste the job posting requirements and responsibilities..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </label>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                      <KeyRound className="h-4 w-4 text-indigo-600" />
                      AI Engine Configuration
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={forceLocal}
                        onChange={(e) => setForceLocal(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      Local ATS only
                    </label>
                  </div>

                  {!forceLocal && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <label className="sm:col-span-2">
                        <span className="mb-1 block text-xs font-medium text-slate-600">
                          OpenAI API Key (optional)
                        </span>
                        <input
                          type="password"
                          value={apiKey}
                          onChange={(e) => setApiKey(e.target.value)}
                          placeholder="sk-... (or set OPENAI_API_KEY in .env.local)"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                        />
                      </label>

                      <label>
                        <span className="mb-1 block text-xs font-medium text-slate-600">
                          Model
                        </span>
                        <select
                          value={model}
                          onChange={(e) => setModel(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                        >
                          <option value="gpt-4o-mini">gpt-4o-mini</option>
                          <option value="gpt-4o">gpt-4o</option>
                          <option value="gpt-4.1-mini">gpt-4.1-mini</option>
                        </select>
                      </label>
                    </div>
                  )}

                  <p className="mt-2.5 text-[11px] text-slate-500">
                    Your key is used only for this request and never saved to history or disk. Without a key, the built-in local ATS analyzer runs automatically.
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Resume
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleAnalyze()}
                    disabled={isAnalyzing}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Analyzing Resume...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Analyze Resume
                      </>
                    )}
                  </button>
                </div>
              </section>
            )}

            {/* STEP 3: Tabbed Analysis Results & Side-by-Side Comparison */}
            {step === 3 && result && (
              <section className="space-y-4">
                <ResultsTabs
                  result={result}
                  resumeText={resumeText}
                  compareEntry={compareEntry}
                  onClearCompare={() => setCompareHistoryId(null)}
                  onApplyRewrite={handleApplyRewrite}
                  onCopyReport={() =>
                    void copyText(formatAnalysisAsMarkdown(result), "report")
                  }
                  copiedKey={copiedKey}
                  onCopyText={(text, key) => void copyText(text, key)}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Edit Target Role / JD
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleAnalyze()}
                    disabled={isAnalyzing}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Re-Analyzing...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Re-Analyze Updated Resume
                      </>
                    )}
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
