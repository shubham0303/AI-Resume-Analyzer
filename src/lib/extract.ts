import mammoth from "mammoth";
import type { ExtractedResume } from "../types/analysis";

export const MAX_RESUME_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export class ExtractionError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "ExtractionError";
    this.statusCode = statusCode;
  }
}

export function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\t\u00A0]+/g, " ")
    .replace(/[ ]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

export function detectFileType(
  fileName: string,
  mimeType?: string,
): "pdf" | "docx" | "txt" {
  const lowerName = fileName.toLowerCase();
  const lowerMime = (mimeType ?? "").toLowerCase();

  if (lowerName.endsWith(".pdf") || lowerMime === "application/pdf") {
    return "pdf";
  }

  if (
    lowerName.endsWith(".docx") ||
    lowerMime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }

  if (
    lowerName.endsWith(".txt") ||
    lowerName.endsWith(".md") ||
    lowerMime.startsWith("text/plain") ||
    lowerMime === "text/markdown"
  ) {
    return "txt";
  }

  throw new ExtractionError(
    "Unsupported file format. Please upload a PDF, DOCX, TXT, or MD resume.",
    415,
  );
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export async function extractTextFromFile(
  buffer: Buffer,
  fileName: string,
  mimeType?: string,
): Promise<ExtractedResume> {
  if (!buffer || buffer.length === 0) {
    throw new ExtractionError("The uploaded file is empty.");
  }

  if (buffer.length > MAX_RESUME_FILE_BYTES) {
    throw new ExtractionError(
      "File exceeds the 10 MB size limit. Please upload a smaller resume.",
      413,
    );
  }

  const fileType = detectFileType(fileName, mimeType);
  let rawText = "";
  let pageCount: number | undefined;

  if (fileType === "txt") {
    rawText = buffer.toString("utf-8");
  } else if (fileType === "docx") {
    try {
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value ?? "";
    } catch {
      throw new ExtractionError(
        "Could not read this DOCX file. Make sure it is a valid Word document.",
      );
    }
  } else if (fileType === "pdf") {
    try {
      // Import the internal parser directly to skip pdf-parse's index.js test-file side effect.
      const pdfParseModule = await import("pdf-parse/lib/pdf-parse.js");
      const pdfParse = (
        typeof pdfParseModule.default === "function"
          ? pdfParseModule.default
          : pdfParseModule
      ) as (dataBuffer: Buffer) => Promise<{ text?: string; numpages?: number }>;

      const parsed = await pdfParse(buffer);
      rawText = parsed.text ?? "";
      pageCount = typeof parsed.numpages === "number" ? parsed.numpages : undefined;
    } catch {
      throw new ExtractionError(
        "Could not parse this PDF file. Ensure it is not password-protected or corrupted.",
      );
    }
  }

  const normalized = normalizeExtractedText(rawText);
  if (!normalized || countWords(normalized) < 10) {
    throw new ExtractionError(
      "No readable text was extracted from this file. If this is a scanned image PDF, export a text-based PDF or paste the resume text directly.",
    );
  }

  return {
    text: normalized,
    fileName,
    fileType,
    wordCount: countWords(normalized),
    pageCount,
  };
}
