import assert from "node:assert/strict";
import test from "node:test";
import {
  ExtractionError,
  detectFileType,
  extractTextFromFile,
  normalizeExtractedText,
} from "../src/lib/extract.ts";
import {
  analyzeResumeLocally,
  extractBulletPoints,
  extractKeywordsFromJobDescription,
} from "../src/lib/local-analyzer.ts";
import { analyzeResume } from "../src/lib/openai-analyzer.ts";

const SAMPLE_RESUME = `Jordan Rivera
jordan.rivera@example.com | (555) 234-5678 | linkedin.com/in/jordanrivera

SUMMARY
Full-Stack Software Engineer with 4+ years building web applications.

EXPERIENCE
Senior Engineer — Nimbus Cloud
- Architected analytics dashboard in Next.js and TypeScript serving 45,000+ users.
- Reduced API p95 latency by 38% using Redis caching and PostgreSQL tuning.
- Responsible for mentoring 3 junior engineers across frontend services.

SKILLS
TypeScript, React, Next.js, Node.js, PostgreSQL, Redis, Docker

EDUCATION
B.S. in Computer Science — University of Washington`;

test("detectFileType handles pdf, docx, txt, and rejects unsupported types", () => {
  assert.equal(detectFileType("resume.pdf"), "pdf");
  assert.equal(detectFileType("resume.DOCX"), "docx");
  assert.equal(detectFileType("resume.txt"), "txt");
  assert.equal(detectFileType("resume.md"), "txt");
  assert.throws(
    () => detectFileType("photo.png", "image/png"),
    (err: unknown) => err instanceof ExtractionError && err.statusCode === 415,
  );
});

test("extractTextFromFile extracts and normalizes plain text resumes", async () => {
  const raw = "Jane Doe\r\njane@example.com\r\n\r\n\r\nEXPERIENCE\t\tBuilt web apps using TypeScript, React, and PostgreSQL for 10,000 users.";
  const extracted = await extractTextFromFile(Buffer.from(raw, "utf-8"), "resume.txt");
  assert.equal(extracted.fileType, "txt");
  assert.ok(extracted.wordCount >= 10);
  assert.ok(!extracted.text.includes("\r\n"));
  assert.equal(
    normalizeExtractedText("a   b\n\n\n\nc"),
    "a b\n\nc",
  );
});

test("extractTextFromFile rejects empty or too-short files", async () => {
  await assert.rejects(
    () => extractTextFromFile(Buffer.from("", "utf-8"), "empty.txt"),
    ExtractionError,
  );
  await assert.rejects(
    () => extractTextFromFile(Buffer.from("Too short", "utf-8"), "short.txt"),
    ExtractionError,
  );
});

test("extractKeywordsFromJobDescription and analyzeResumeLocally compute ATS & match scores", () => {
  const jd =
    "Looking for a Senior Full-Stack Engineer skilled in TypeScript, React, Next.js, Node.js, PostgreSQL, Kubernetes, and AWS.";
  const jdKeywords = extractKeywordsFromJobDescription(jd);
  assert.ok(jdKeywords.includes("typescript"));
  assert.ok(jdKeywords.includes("kubernetes"));

  const bullets = extractBulletPoints(SAMPLE_RESUME);
  assert.equal(bullets.length, 3);

  const result = analyzeResumeLocally({
    resumeText: SAMPLE_RESUME,
    jobDescription: jd,
    targetRole: "Senior Full-Stack Engineer",
  });

  assert.equal(result.mode, "local-fallback");
  assert.ok(result.overallScore >= 50 && result.overallScore <= 100);
  assert.ok(result.jobMatchScore !== null && result.jobMatchScore > 0);
  assert.ok(result.keywords.matched.includes("typescript"));
  assert.ok(result.keywords.missing.includes("kubernetes"));
  assert.ok(result.bulletRewrites.length >= 1);
  assert.ok(
    result.bulletRewrites.some((r) =>
      r.original.toLowerCase().includes("responsible for"),
    ),
  );
});

test("analyzeResume falls back cleanly when no OpenAI API key is set", async () => {
  const prevKey = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;

  try {
    const result = await analyzeResume({
      resumeText: SAMPLE_RESUME,
      jobDescription: "Need TypeScript, React, Next.js, and AWS experience.",
    });

    assert.equal(result.mode, "local-fallback");
    assert.ok(result.fallbackReason?.includes("No OpenAI API key"));
    assert.equal(result.scoreBreakdown.length, 4);
  } finally {
    if (prevKey !== undefined) {
      process.env.OPENAI_API_KEY = prevKey;
    }
  }
});
