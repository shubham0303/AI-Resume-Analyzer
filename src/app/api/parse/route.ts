import { NextResponse } from "next/server";
import { ExtractionError, extractTextFromFile } from "@/lib/extract";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a PDF, DOCX, or TXT resume file." },
        { status: 400 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const extracted = await extractTextFromFile(buffer, file.name, file.type);

    return NextResponse.json(extracted, { status: 200 });
  } catch (err) {
    if (err instanceof ExtractionError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.statusCode },
      );
    }

    return NextResponse.json(
      { error: "Unexpected error while extracting text from resume." },
      { status: 500 },
    );
  }
}
