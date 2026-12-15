import type {
  AnalysisMetadata,
  BulletRewrite,
  CategoryScore,
  KeywordAnalysis,
  ResumeAnalysisResult,
  SectionFeedback,
} from "../types/analysis";

const STOPWORDS = new Set([
  "a", "about", "above", "across", "after", "all", "also", "an", "and", "any",
  "are", "as", "at", "be", "because", "been", "being", "between", "both",
  "build", "building", "but", "by", "can", "company", "create", "data",
  "day", "deliver", "demonstrated", "ability", "including", "ensure",
  "excellent", "experience", "experienced", "fast", "for", "from", "good",
  "great", "have", "having", "help", "high", "ideal", "in", "into", "is",
  "it", "its", "job", "join", "knowledge", "looking", "make", "may", "more",
  "most", "must", "need", "new", "not", "of", "on", "one", "or", "other",
  "our", "out", "over", "own", "part", "people", "plus", "position",
  "preferred", "proven", "qualifications", "required", "requirements",
  "responsibilities", "role", "same", "seek", "seeking", "skills", "solid",
  "some", "strong", "such", "support", "take", "team", "teams", "than",
  "that", "the", "their", "them", "then", "there", "these", "they", "this",
  "those", "through", "to", "under", "understanding", "up", "use", "using",
  "very", "we", "well", "what", "when", "where", "which", "while", "who",
  "will", "with", "within", "work", "working", "would", "year", "years",
  "you", "your",
]);

const KNOWN_SKILLS = [
  "typescript", "javascript", "python", "java", "go", "golang", "rust", "c++",
  "c#", "sql", "nosql", "react", "next.js", "nextjs", "node.js", "nodejs",
  "express", "fastapi", "django", "flask", "spring boot", "graphql", "rest api",
  "postgresql", "mysql", "mongodb", "redis", "elasticsearch", "kafka",
  "aws", "azure", "gcp", "docker", "kubernetes", "terraform", "ci/cd",
  "github actions", "linux", "git", "html", "css", "tailwind css", "sass",
  "jest", "vitest", "playwright", "cypress", "pytest", "junit",
  "machine learning", "deep learning", "nlp", "llm", "openai", "langchain",
  "pytorch", "tensorflow", "scikit-learn", "pandas", "numpy", "spark",
  "tableau", "power bi", "figma", "agile", "scrum", "jira", "microservices",
  "distributed systems", "system design", "security", "oauth", "oauth2",
  "product management", "a/b testing", "analytics", "seo", "salesforce",
];

const STRONG_ACTION_VERBS = [
  "accelerated", "architected", "automated", "built", "championed",
  "consolidated", "created", "decreased", "delivered", "designed",
  "developed", "directed", "drove", "eliminated", "engineered",
  "established", "expanded", "generated", "implemented", "improved",
  "increased", "initiated", "launched", "led", "mentored", "migrated",
  "modernized", "negotiated", "optimized", "orchestrated", "owned",
  "pioneered", "reduced", "redesigned", "refactored", "scaled",
  "shipped", "simplified", "spearheaded", "standardized", "streamlined",
  "transformed",
];

const WEAK_OPENERS: Array<{ pattern: RegExp; verb: string; tip: string }> = [
  {
    pattern: /^(?:was\s+)?responsible\s+for\s+/i,
    verb: "Led",
    tip: "Replace passive 'Responsible for' with a direct ownership verb and measurable outcome.",
  },
  {
    pattern: /^helped\s+(?:with\s+|to\s+)?/i,
    verb: "Contributed to",
    tip: "Clarify your direct contribution instead of 'Helped', and specify the impact.",
  },
  {
    pattern: /^worked\s+(?:on|with)\s+/i,
    verb: "Engineered",
    tip: "Replace vague 'Worked on' with a concrete verb describing what you built or improved.",
  },
  {
    pattern: /^assisted\s+(?:in\s+|with\s+)?/i,
    verb: "Supported",
    tip: "Highlight the specific deliverable you drove rather than 'Assisted'.",
  },
  {
    pattern: /^duties\s+included\s+/i,
    verb: "Executed",
    tip: "Avoid job-description phrasing like 'Duties included'; lead with accomplishments.",
  },
  {
    pattern: /^tasked\s+with\s+/i,
    verb: "Delivered",
    tip: "Focus on what you delivered and its business result rather than what you were assigned.",
  },
];

const SECTION_PATTERNS: Array<{ name: string; regex: RegExp; required: boolean }> = [
  {
    name: "Summary",
    regex: /^(?:professional\s+summary|summary|profile|objective|about(?:\s+me)?)\b/im,
    required: false,
  },
  {
    name: "Experience",
    regex: /^(?:work\s+experience|professional\s+experience|experience|employment(?:\s+history)?)\b/im,
    required: true,
  },
  {
    name: "Skills",
    regex: /^(?:technical\s+skills|core\s+competencies|skills|technologies|tech\s+stack)\b/im,
    required: true,
  },
  {
    name: "Education",
    regex: /^(?:education|academic\s+background|certifications?\s*(?:&|and)\s*education)\b/im,
    required: true,
  },
  {
    name: "Projects",
    regex: /^(?:projects|selected\s+projects|key\s+projects|personal\s+projects)\b/im,
    required: false,
  },
];

const METRIC_REGEX =
  /(?:\$?\d+(?:[.,]\d+)?\s*%|\$\s*\d+(?:[.,]\d+)?[kKmMbB]?|\b\d+(?:[.,]\d+)?\s*(?:x|k|m|b|\+|ms|s|hrs?|hours?|days?|weeks?|months?|users?|customers?|clients?|engineers?|requests?|rps|qps)\b)/i;

export function extractBulletPoints(resumeText: string): string[] {
  const lines = resumeText.split(/\r?\n/);
  const bullets: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (/^(?:[•●▪◦\-*]|\d+\.)\s+/.test(trimmed)) {
      const cleaned = trimmed.replace(/^(?:[•●▪◦\-*]|\d+\.)\s+/, "").trim();
      if (cleaned.split(/\s+/).length >= 4) {
        bullets.push(cleaned);
      }
    }
  }

  return bullets;
}

export function extractKeywordsFromJobDescription(jobDescription: string): string[] {
  const normalized = jobDescription.toLowerCase();
  const found: string[] = [];
  const seen = new Set<string>();

  for (const skill of KNOWN_SKILLS) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(?:^|[^a-z0-9+#.])${escaped}(?:$|[^a-z0-9+#.])`, "i");
    if (regex.test(normalized) && !seen.has(skill)) {
      seen.add(skill);
      found.push(skill);
    }
  }

  const tokens = normalized
    .replace(/[^a-z0-9+#.\-\s]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[.\-]+|[.\-]+$/g, ""))
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t) && !/^\d+$/.test(t));

  const counts = new Map<string, number>();
  for (const token of tokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  const sortedTokens = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([token]) => token);

  for (const token of sortedTokens) {
    if (!seen.has(token)) {
      seen.add(token);
      found.push(token);
    }
    if (found.length >= 24) break;
  }

  return found;
}

function containsKeyword(haystackLower: string, keyword: string): boolean {
  const escaped = keyword.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(?:^|[^a-z0-9+#.])${escaped}(?:$|[^a-z0-9+#.])`, "i");
  return regex.test(haystackLower);
}

function buildSectionFeedback(
  resumeText: string,
  bullets: string[],
  quantifiedCount: number,
): SectionFeedback[] {
  const results: SectionFeedback[] = [];
  const hasEmail = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(resumeText);
  const hasPhoneOrLink =
    /(?:\+?\d[\d\s\-()]{7,}\d|linkedin\.com|github\.com|https?:\/\/)/i.test(
      resumeText,
    );

  results.push({
    section: "Contact & Header",
    status: hasEmail && hasPhoneOrLink ? "strong" : hasEmail || hasPhoneOrLink ? "needs-work" : "missing",
    score: (hasEmail ? 50 : 0) + (hasPhoneOrLink ? 50 : 0),
    strengths: [
      ...(hasEmail ? ["Includes a parseable email address for ATS contact extraction."] : []),
      ...(hasPhoneOrLink ? ["Provides phone or profile links (LinkedIn/GitHub/portfolio)."] : []),
    ],
    improvements: [
      ...(!hasEmail ? ["Add a standard professional email address in plain text near the top."] : []),
      ...(!hasPhoneOrLink ? ["Include a phone number and LinkedIn/GitHub URL in the header."] : []),
    ],
  });

  const lower = resumeText.toLowerCase();

  for (const section of SECTION_PATTERNS) {
    const present = section.regex.test(resumeText);
    if (!present) {
      results.push({
        section: section.name,
        status: section.required ? "missing" : "needs-work",
        score: section.required ? 20 : 50,
        strengths: [],
        improvements: [
          section.required
            ? `Add a clearly labeled "${section.name}" heading so ATS parsers index your background reliably.`
            : `Consider adding a concise "${section.name}" section to highlight relevant context.`,
        ],
      });
      continue;
    }

    if (section.name === "Experience") {
      const ratio = bullets.length > 0 ? quantifiedCount / bullets.length : 0;
      const expScore = Math.min(100, Math.round(55 + Math.min(bullets.length, 8) * 3 + ratio * 25));
      results.push({
        section: "Experience",
        status: expScore >= 75 ? "strong" : "needs-work",
        score: expScore,
        strengths: [
          "Experience section is clearly labeled for ATS parsing.",
          ...(bullets.length >= 4
            ? [`Detected ${bullets.length} structured bullet points.`]
            : []),
          ...(quantifiedCount > 0
            ? [`${quantifiedCount} bullet(s) include measurable numbers or metrics.`]
            : []),
        ],
        improvements: [
          ...(bullets.length < 4
            ? ["Break dense paragraphs into concise bullet points (3-5 bullets per role)."]
            : []),
          ...(quantifiedCount < Math.max(2, Math.floor(bullets.length * 0.4))
            ? ["Add concrete metrics (%, $, latency, time saved, team/user scale) to more experience bullets."]
            : []),
        ],
      });
    } else if (section.name === "Skills") {
      const matchedKnown = KNOWN_SKILLS.filter((skill) =>
        containsKeyword(lower, skill),
      ).length;
      const skillsScore = Math.min(100, 60 + Math.min(matchedKnown, 10) * 4);
      results.push({
        section: "Skills",
        status: skillsScore >= 75 ? "strong" : "needs-work",
        score: skillsScore,
        strengths: ["Dedicated Skills section makes keyword matching easy for recruiters and ATS."],
        improvements:
          matchedKnown < 6
            ? ["Group core tools, languages, and frameworks by category (e.g. Languages, Frameworks, Cloud/Infra)."]
            : [],
      });
    } else {
      results.push({
        section: section.name,
        status: "strong",
        score: 85,
        strengths: [`Clear "${section.name}" section detected.`],
        improvements:
          section.name === "Summary"
            ? ["Keep your summary to 2-3 tailored lines highlighting years of experience and target domain impact."]
            : [],
      });
    }
  }

  return results;
}

function buildBulletRewrites(
  bullets: string[],
  missingKeywords: string[],
): BulletRewrite[] {
  const rewrites: BulletRewrite[] = [];

  for (const bullet of bullets) {
    if (rewrites.length >= 4) break;

    const weakMatch = WEAK_OPENERS.find((item) => item.pattern.test(bullet));
    const hasMetric = METRIC_REGEX.test(bullet);

    if (weakMatch) {
      const stripped = bullet.replace(weakMatch.pattern, "");
      const capitalizedRest = stripped.charAt(0).toLowerCase() + stripped.slice(1);
      const metricSuffix = hasMetric
        ? ""
        : ", driving a [X%] improvement in [key metric]";
      rewrites.push({
        section: "Experience",
        original: bullet,
        improved: `${weakMatch.verb} ${capitalizedRest.replace(/\.$/, "")}${metricSuffix}.`,
        reason: weakMatch.tip,
      });
      continue;
    }

    if (!hasMetric) {
      const firstWord = bullet.split(/\s+/)[0]?.toLowerCase() ?? "";
      const startsStrong = STRONG_ACTION_VERBS.includes(firstWord);
      const suggestedVerb = startsStrong ? "" : "Delivered ";
      const body = startsStrong
        ? bullet.replace(/\.$/, "")
        : bullet.charAt(0).toLowerCase() + bullet.slice(1).replace(/\.$/, "");
      const keywordHint =
        missingKeywords.length > 0 ? ` using ${missingKeywords[0]}` : "";

      rewrites.push({
        section: "Experience",
        original: bullet,
        improved: `${suggestedVerb}${body}${keywordHint}, resulting in [measurable outcome, e.g. 20% faster turnaround / $X saved].`,
        reason:
          "Adds quantifiable impact placeholders so recruiters immediately see the scope and outcome of your work.",
      });
    }
  }

  if (rewrites.length === 0 && bullets.length > 0) {
    const sample = bullets[0];
    rewrites.push({
      section: "Experience",
      original: sample,
      improved: `${sample.replace(/\.$/, "")} — aligned to [target role priority] across [team/user scale].`,
      reason:
        "Even strong bullets can be tightened further by anchoring scope and business priority to the target role.",
    });
  }

  return rewrites;
}

export function analyzeResumeLocally(params: {
  resumeText: string;
  jobDescription?: string;
  targetRole?: string;
  fallbackReason?: string;
}): ResumeAnalysisResult {
  const resumeText = params.resumeText.trim();
  const jobDescription = (params.jobDescription ?? "").trim();
  const hasJobDescription = jobDescription.length >= 20;

  const words = resumeText ? resumeText.split(/\s+/).length : 0;
  const bullets = extractBulletPoints(resumeText);
  const quantifiedBullets = bullets.filter((b) => METRIC_REGEX.test(b));

  const metadata: AnalysisMetadata = {
    wordCount: words,
    bulletCount: bullets.length,
    quantifiedBulletCount: quantifiedBullets.length,
    hasJobDescription,
  };

  const resumeLower = resumeText.toLowerCase();

  // Keyword extraction & matching
  const targetKeywords = hasJobDescription
    ? extractKeywordsFromJobDescription(jobDescription)
    : KNOWN_SKILLS.filter((skill) =>
        params.targetRole
          ? containsKeyword(params.targetRole.toLowerCase(), skill) ||
            containsKeyword(resumeLower, skill)
          : containsKeyword(resumeLower, skill),
      ).slice(0, 14);

  const matched = targetKeywords.filter((kw) => containsKeyword(resumeLower, kw));
  const missing = hasJobDescription
    ? targetKeywords.filter((kw) => !containsKeyword(resumeLower, kw))
    : [];

  const recommendedAdditions = (
    missing.length > 0
      ? missing
      : ["quantified KPIs", "cross-functional impact", "system scale"]
  ).slice(0, 6);

  const keywords: KeywordAnalysis = {
    matched: matched.slice(0, 15),
    missing: missing.slice(0, 15),
    recommendedAdditions,
  };

  // 1. Keyword & Role Alignment (max 30)
  let keywordScore = 20;
  let jobMatchScore: number | null = null;
  if (hasJobDescription && targetKeywords.length > 0) {
    const matchRatio = matched.length / targetKeywords.length;
    jobMatchScore = Math.min(100, Math.round(matchRatio * 100));
    keywordScore = Math.round(6 + matchRatio * 24);
  } else {
    keywordScore = Math.min(30, 14 + Math.min(matched.length, 8) * 2);
  }

  // 2. Impact & Quantification (max 25)
  const quantRatio =
    bullets.length > 0 ? quantifiedBullets.length / bullets.length : 0;
  const impactScore = Math.min(
    25,
    Math.round(
      (bullets.length >= 3 ? 8 : bullets.length * 2) +
        Math.min(quantRatio * 22, 17),
    ),
  );

  // 3. Structure & ATS Readability (max 25)
  const sectionsPresent = SECTION_PATTERNS.filter((s) =>
    s.regex.test(resumeText),
  ).length;
  const goodLength = words >= 220 && words <= 1100;
  const hasContact = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(resumeText);
  const structureScore = Math.min(
    25,
    sectionsPresent * 4 + (goodLength ? 5 : 2) + (hasContact ? 3 : 0),
  );

  // 4. Action Verbs & Clarity (max 20)
  const strongVerbBullets = bullets.filter((b) => {
    const first = b.split(/\s+/)[0]?.toLowerCase() ?? "";
    return STRONG_ACTION_VERBS.includes(first);
  }).length;
  const weakVerbBullets = bullets.filter((b) =>
    WEAK_OPENERS.some((w) => w.pattern.test(b)),
  ).length;

  const verbRatio =
    bullets.length > 0 ? strongVerbBullets / bullets.length : 0.4;
  const clarityScore = Math.max(
    4,
    Math.min(20, Math.round(8 + verbRatio * 12 - weakVerbBullets * 2)),
  );

  const scoreBreakdown: CategoryScore[] = [
    {
      name: "Keyword & Role Alignment",
      score: keywordScore,
      maxScore: 30,
      summary: hasJobDescription
        ? `Matched ${matched.length} of ${targetKeywords.length} priority terms extracted from the job description.`
        : `Detected ${matched.length} core technical/domain keywords. Add a job description for precise role matching.`,
    },
    {
      name: "Impact & Quantification",
      score: impactScore,
      maxScore: 25,
      summary:
        bullets.length > 0
          ? `${quantifiedBullets.length} of ${bullets.length} bullets include measurable metrics.`
          : "Few bullet points detected; structure accomplishments as measurable bullets.",
    },
    {
      name: "Structure & ATS Readability",
      score: structureScore,
      maxScore: 25,
      summary: `Found ${sectionsPresent} standard resume sections (${words} words total).`,
    },
    {
      name: "Action Verbs & Clarity",
      score: clarityScore,
      maxScore: 20,
      summary:
        weakVerbBullets > 0
          ? `${weakVerbBullets} bullet(s) start with passive phrasing; upgrade to strong ownership verbs.`
          : `${strongVerbBullets} bullet(s) open with strong action verbs.`,
    },
  ];

  const overallScore = Math.max(
    0,
    Math.min(
      100,
      scoreBreakdown.reduce((sum, item) => sum + item.score, 0),
    ),
  );

  const atsCompatibilityScore = Math.min(
    100,
    Math.round(((structureScore / 25) * 0.55 + (keywordScore / 30) * 0.45) * 100),
  );

  const sections = buildSectionFeedback(
    resumeText,
    bullets,
    quantifiedBullets.length,
  );
  const bulletRewrites = buildBulletRewrites(bullets, missing);

  const actionPlan: string[] = [];
  if (missing.length > 0) {
    actionPlan.push(
      `Naturally incorporate high-priority missing keywords (${missing.slice(0, 4).join(", ")}) where you have genuine experience.`,
    );
  }
  if (quantifiedBullets.length < Math.max(3, Math.ceil(bullets.length * 0.5))) {
    actionPlan.push(
      "Quantify at least half of your experience bullets with scale, speed, revenue, or efficiency gains.",
    );
  }
  if (weakVerbBullets > 0) {
    actionPlan.push(
      "Replace passive openers ('Responsible for', 'Worked on') with decisive action verbs.",
    );
  }
  if (!goodLength) {
    actionPlan.push(
      words < 220
        ? "Expand experience and project bullets with specific technologies and outcomes (aim for 350-750 words)."
        : "Trim older or repetitive bullets to keep the resume crisp and scannable (under ~900 words).",
    );
  }
  if (actionPlan.length === 0) {
    actionPlan.push(
      "Tailor your top summary and top 3 experience bullets directly to the target role's primary outcomes.",
    );
  }

  const executiveSummary = hasJobDescription
    ? `Local ATS analysis scored this resume ${overallScore}/100 overall with a ${jobMatchScore ?? 0}% keyword match against the provided job description (${matched.length} matched, ${missing.length} missing keywords).`
    : `Local ATS analysis scored this resume ${overallScore}/100 overall (${atsCompatibilityScore}% ATS readability). Paste a target job description to unlock role-specific keyword matching.`;

  return {
    mode: "local-fallback",
    fallbackReason: params.fallbackReason,
    overallScore,
    atsCompatibilityScore,
    jobMatchScore,
    executiveSummary,
    scoreBreakdown,
    keywords,
    sections,
    bulletRewrites,
    actionPlan,
    metadata,
  };
}
