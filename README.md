# AI Resume Analyzer

A full-stack Next.js and TypeScript web application that evaluates resumes against Applicant Tracking System (ATS) criteria and target job descriptions—featuring PDF/DOCX/TXT parsing, keyword gap analysis, section-by-section feedback, OpenAI-powered bullet rewrites with a local ATS fallback, and a history comparison studio.

## Features

- **Multi-Format Resume Extraction (`POST /api/parse`)**: Drag-and-drop or upload `.pdf`, `.docx`, `.txt`, and `.md` files (up to 10 MB) powered by `pdf-parse` and `mammoth`, or paste and edit resume text directly.
- **3-Step Guided Wizard**:
  1. **Upload Resume**: Parse files or paste resume content with live word count.
  2. **Target Role & AI Engine**: Add a target role, job description, and optional OpenAI API key/model (`gpt-4o-mini`, `gpt-4o`, `gpt-4.1-mini`) or run in **Local ATS only** mode.
  3. **Analysis Results**: Inspect scores, keyword gaps, section feedback, and bullet rewrites.
- **Dual Analysis Engine (`POST /api/analyze`)**:
  - **OpenAI Mode**: Structured JSON analysis using `OPENAI_API_KEY` (via `.env.local` or per-request input in the UI).
  - **Local ATS Fallback**: Deterministic ATS scoring across 4 weighted categories (*Keyword & Role Alignment*, *Impact & Quantification*, *Structure & ATS Readability*, *Action Verbs & Clarity*) when no API key is provided or if OpenAI is unavailable.
- **Tabbed Results & Side-by-Side Comparison**:
  - **Overview**: Overall Score, ATS Readability, Job Match gauge, score breakdown bars, and priority action plan.
  - **Keywords**: Matched keywords, missing terms from the job description, and recommended additions.
  - **Sections**: Score and feedback cards for Contact/Header, Summary, Experience, Skills, Education, and Projects.
  - **Bullet Rewrites**: Side-by-side view comparing your live resume (with matched lines highlighted) against rewrite cards with **Copy** and **Apply to Resume** buttons, plus Markdown report export.
- **History Sidebar & Score Comparison**: Saves up to 12 recent analyses in browser `localStorage` (API keys are never stored) and shows score deltas (`Overall`, `ATS`, `Job Match`) against previous scans.

## Tech Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript
- **Styling & Icons**: Tailwind CSS v4, Lucide React
- **Parsing & AI**: `pdf-parse`, `mammoth`, `openai`
- **Testing**: Node.js built-in test runner (`node --experimental-strip-types --test`)

## Getting Started

1. **Install dependencies**:
   ```powershell
   npm.cmd install
   ```
2. **Configure environment (optional)**:
   ```powershell
   Copy-Item .env.example .env.local
   ```
   Add `OPENAI_API_KEY=...` in `.env.local` if you want server-side OpenAI analysis by default (or enter your key per-request in the UI, or use the built-in local ATS analyzer without a key).
3. **Run the app**:
   - **Windows 1-click**: Double-click `start.bat`
   - **Terminal**:
     ```powershell
     npm.cmd run dev
     ```
4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

- `npm.cmd run dev` — Start development server
- `npm.cmd run build` — Build production bundle
- `npm.cmd run start` — Start production server
- `npm.cmd run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `npm.cmd test` — Run unit tests (`tests/analyzer.test.ts`)

## Project Structure

```text
src/
  app/
    api/
      analyze/route.ts   # Resume analysis endpoint (OpenAI + local fallback)
      parse/route.ts     # PDF/DOCX/TXT text extraction endpoint
    globals.css
    layout.tsx
    page.tsx
  components/
    HistorySidebar.tsx   # Saved scans & score comparison sidebar
    ResultsTabs.tsx      # Overview, Keywords, Sections, Bullet Rewrites tabs
    ResumeAnalyzerApp.tsx# 3-step wizard shell
    ScoreGauge.tsx       # SVG circular score gauge
  lib/
    extract.ts           # File validation & text extraction
    history.ts           # localStorage history helpers
    local-analyzer.ts    # Deterministic ATS & keyword scoring engine
    openai-analyzer.ts   # OpenAI integration with fallback handling
  types/
    analysis.ts
    pdf-parse.d.ts
tests/
  analyzer.test.ts       # Unit tests for extraction and analysis
start.bat                # Windows 1-click launcher
```
