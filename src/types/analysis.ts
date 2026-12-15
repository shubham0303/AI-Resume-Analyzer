export type AnalysisMode = "openai" | "local-fallback";

export interface CategoryScore {
  name: string;
  score: number;
  maxScore: number;
  summary: string;
}

export interface SectionFeedback {
  section: string;
  status: "strong" | "needs-work" | "missing";
  score: number;
  strengths: string[];
  improvements: string[];
}

export interface BulletRewrite {
  section: string;
  original: string;
  improved: string;
  reason: string;
}

export interface KeywordAnalysis {
  matched: string[];
  missing: string[];
  recommendedAdditions: string[];
}

export interface AnalysisMetadata {
  wordCount: number;
  bulletCount: number;
  quantifiedBulletCount: number;
  hasJobDescription: boolean;
}

export interface ResumeAnalysisResult {
  mode: AnalysisMode;
  model?: string;
  fallbackReason?: string;
  overallScore: number;
  atsCompatibilityScore: number;
  jobMatchScore: number | null;
  executiveSummary: string;
  scoreBreakdown: CategoryScore[];
  keywords: KeywordAnalysis;
  sections: SectionFeedback[];
  bulletRewrites: BulletRewrite[];
  actionPlan: string[];
  metadata: AnalysisMetadata;
}

export interface ExtractedResume {
  text: string;
  fileName: string;
  fileType: "pdf" | "docx" | "txt";
  wordCount: number;
  pageCount?: number;
}

export interface SavedAnalysisEntry {
  id: string;
  createdAt: string;
  title: string;
  targetRole: string;
  fileName?: string;
  resumeText: string;
  jobDescription: string;
  result: ResumeAnalysisResult;
}
