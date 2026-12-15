import OpenAI from "openai";
import { analyzeResumeLocally } from "./local-analyzer.ts";
import type {
  BulletRewrite,
  CategoryScore,
  ResumeAnalysisResult,
  SectionFeedback,
} from "../types/analysis.ts";

export interface AnalyzeResumeInput {
  resumeText: string;
  jobDescription?: string;
  targetRole?: string;
  apiKey?: string;
  model?: string;
}

const DEFAULT_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function asStringArray(value: unknown, maxItems = 12): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, maxItems);
}

function sanitizeOpenAIResponse(
  raw: Record<string, unknown>,
  baseline: ResumeAnalysisResult,
  model: string,
): ResumeAnalysisResult {
  const hasJobDescription = baseline.metadata.hasJobDescription;

  const rawBreakdown = Array.isArray(raw.scoreBreakdown) ? raw.scoreBreakdown : [];
  const scoreBreakdown: CategoryScore[] =
    rawBreakdown.length >= 3
      ? rawBreakdown.slice(0, 6).map((item, idx) => {
          const obj = (item ?? {}) as Record<string, unknown>;
          const fallbackCat = baseline.scoreBreakdown[idx] ?? {
            name: `Category ${idx + 1}`,
            score: 15,
            maxScore: 25,
            summary: "",
          };
          const maxScore = clamp(obj.maxScore, 5, 100, fallbackCat.maxScore);
          return {
            name:
              typeof obj.name === "string" && obj.name.trim()
                ? obj.name.trim()
                : fallbackCat.name,
            score: clamp(obj.score, 0, maxScore, fallbackCat.score),
            maxScore,
            summary:
              typeof obj.summary === "string" && obj.summary.trim()
                ? obj.summary.trim()
                : fallbackCat.summary,
          };
        })
      : baseline.scoreBreakdown;

  const rawSections = Array.isArray(raw.sections) ? raw.sections : [];
  const sections: SectionFeedback[] =
    rawSections.length > 0
      ? rawSections.slice(0, 8).map((item, idx) => {
          const obj = (item ?? {}) as Record<string, unknown>;
          const status =
            obj.status === "strong" ||
            obj.status === "needs-work" ||
            obj.status === "missing"
              ? obj.status
              : "needs-work";
          return {
            section:
              typeof obj.section === "string" && obj.section.trim()
                ? obj.section.trim()
                : `Section ${idx + 1}`,
            status,
            score: clamp(obj.score, 0, 100, 70),
            strengths: asStringArray(obj.strengths, 5),
            improvements: asStringArray(obj.improvements, 5),
          };
        })
      : baseline.sections;

  const rawRewrites = Array.isArray(raw.bulletRewrites) ? raw.bulletRewrites : [];
  const bulletRewrites: BulletRewrite[] = rawRewrites
    .slice(0, 6)
    .map((item) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      return {
        section:
          typeof obj.section === "string" && obj.section.trim()
            ? obj.section.trim()
            : "Experience",
        original:
          typeof obj.original === "string" ? obj.original.trim() : "",
        improved:
          typeof obj.improved === "string" ? obj.improved.trim() : "",
        reason: typeof obj.reason === "string" ? obj.reason.trim() : "",
      };
    })
    .filter((r) => r.original.length > 0 && r.improved.length > 0);

  const rawKeywords = (raw.keywords ?? {}) as Record<string, unknown>;
  const keywords = {
    matched: asStringArray(rawKeywords.matched, 16),
    missing: asStringArray(rawKeywords.missing, 16),
    recommendedAdditions: asStringArray(rawKeywords.recommendedAdditions, 10),
  };

  return {
    mode: "openai",
    model,
    overallScore: clamp(raw.overallScore, 0, 100, baseline.overallScore),
    atsCompatibilityScore: clamp(
      raw.atsCompatibilityScore,
      0,
      100,
      baseline.atsCompatibilityScore,
    ),
    jobMatchScore: hasJobDescription
      ? clamp(raw.jobMatchScore, 0, 100, baseline.jobMatchScore ?? 70)
      : null,
    executiveSummary:
      typeof raw.executiveSummary === "string" && raw.executiveSummary.trim()
        ? raw.executiveSummary.trim()
        : baseline.executiveSummary,
    scoreBreakdown,
    keywords:
      keywords.matched.length > 0 || keywords.missing.length > 0
        ? keywords
        : baseline.keywords,
    sections,
    bulletRewrites:
      bulletRewrites.length > 0 ? bulletRewrites : baseline.bulletRewrites,
    actionPlan:
      asStringArray(raw.actionPlan, 6).length > 0
        ? asStringArray(raw.actionPlan, 6)
        : baseline.actionPlan,
    metadata: baseline.metadata,
  };
}

export async function analyzeResume(
  input: AnalyzeResumeInput,
): Promise<ResumeAnalysisResult> {
  const baseline = analyzeResumeLocally({
    resumeText: input.resumeText,
    jobDescription: input.jobDescription,
    targetRole: input.targetRole,
  });

  const resolvedKey = (input.apiKey || process.env.OPENAI_API_KEY || "").trim();
  if (!resolvedKey) {
    return {
      ...baseline,
      fallbackReason:
        "No OpenAI API key provided — showing deterministic local ATS analysis.",
    };
  }

  const model = (input.model || DEFAULT_MODEL).trim();

  try {
    const client = new OpenAI({ apiKey: resolvedKey });
    const systemPrompt = `You are an expert technical recruiter and ATS (Applicant Tracking System) resume reviewer.
Analyze the candidate's resume objectively. Never invent metrics, companies, or skills the candidate did not state; when suggesting quantifiable improvements in rewrites, use clear bracketed placeholders like [X%] or [N users] if the resume lacks exact numbers.
Return ONLY valid JSON matching this exact TypeScript shape:
{
  "overallScore": number (0-100),
  "atsCompatibilityScore": number (0-100),
  "jobMatchScore": number | null (0-100 if jobDescription provided, else null),
  "executiveSummary": string (2-3 crisp sentences),
  "scoreBreakdown": [
    { "name": "Keyword & Role Alignment", "score": number, "maxScore": 30, "summary": string },
    { "name": "Impact & Quantification", "score": number, "maxScore": 25, "summary": string },
    { "name": "Structure & ATS Readability", "score": number, "maxScore": 25, "summary": string },
    { "name": "Action Verbs & Clarity", "score": number, "maxScore": 20, "summary": string }
  ],
  "keywords": {
    "matched": string[],
    "missing": string[],
    "recommendedAdditions": string[]
  },
  "sections": [
    {
      "section": string,
      "status": "strong" | "needs-work" | "missing",
      "score": number (0-100),
      "strengths": string[],
      "improvements": string[]
    }
  ],
  "bulletRewrites": [
    {
      "section": string,
      "original": string (exact bullet from the resume),
      "improved": string (stronger ATS/impact rewrite),
      "reason": string
    }
  ],
  "actionPlan": string[] (3-5 concrete next steps ordered by impact)
}`;

    const userPrompt = [
      input.targetRole?.trim()
        ? `Target Role: ${input.targetRole.trim()}`
        : "Target Role: Not specified",
      input.jobDescription?.trim()
        ? `Job Description:\n"""\n${input.jobDescription.trim().slice(0, 8000)}\n"""`
        : "Job Description: Not provided",
      `Resume Text:\n"""\n${input.resumeText.trim().slice(0, 14000)}\n"""`,
    ].join("\n\n");

    const completion = await client.chat.completions.create({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Empty response from OpenAI.");
    }

    const parsed = JSON.parse(content) as Record<string, unknown>;
    return sanitizeOpenAIResponse(parsed, baseline, model);
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : "Unknown OpenAI error";
    // Strip anything resembling an API key if ever echoed in an error message
    const safeMessage = rawMessage.replace(/sk-[A-Za-z0-9_-]{8,}/g, "sk-***");
    return {
      ...baseline,
      fallbackReason: `OpenAI analysis unavailable (${safeMessage}). Showing local ATS fallback analysis.`,
    };
  }
}
