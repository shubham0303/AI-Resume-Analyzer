import { NextResponse } from "next/server";
import { analyzeResumeLocally } from "@/lib/local-analyzer";
import { analyzeResume } from "@/lib/openai-analyzer";

export const runtime = "nodejs";

interface AnalyzeRequestBody {
  resumeText?: unknown;
  jobDescription?: unknown;
  targetRole?: unknown;
  apiKey?: unknown;
  model?: unknown;
  forceLocal?: unknown;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AnalyzeRequestBody;

    if (typeof body.resumeText !== "string" || body.resumeText.trim().length < 30) {
      return NextResponse.json(
        {
          error:
            "Please provide resume text (at least 30 characters) by uploading a file or pasting your resume.",
        },
        { status: 400 },
      );
    }

    const resumeText = body.resumeText.trim();
    const jobDescription =
      typeof body.jobDescription === "string" ? body.jobDescription : undefined;
    const targetRole =
      typeof body.targetRole === "string" ? body.targetRole : undefined;
    const apiKey = typeof body.apiKey === "string" ? body.apiKey : undefined;
    const model = typeof body.model === "string" ? body.model : undefined;
    const forceLocal = body.forceLocal === true;

    const result = forceLocal
      ? analyzeResumeLocally({
          resumeText,
          jobDescription,
          targetRole,
          fallbackReason: "Local ATS mode selected.",
        })
      : await analyzeResume({
          resumeText,
          jobDescription,
          targetRole,
          apiKey,
          model,
        });

    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to analyze resume. Please check your request and try again." },
      { status: 400 },
    );
  }
}
