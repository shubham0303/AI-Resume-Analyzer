import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Resume Analyzer | ATS Score, Keyword Match & Bullet Rewrites",
  description:
    "Upload a PDF, DOCX, or TXT resume, match it against a job description, and get ATS scoring, section feedback, and AI bullet rewrites.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
