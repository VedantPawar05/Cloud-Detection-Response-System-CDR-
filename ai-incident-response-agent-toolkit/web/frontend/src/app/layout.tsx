import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cloud Detection & Response System | AI-Assisted Incident Investigation",
  description: "AI-based cloud incident detection, correlation, local LLM investigation, and staged containment.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark bg-[#090d16] text-slate-100 antialiased">
      <body className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col font-sans">
        {children}
      </body>
    </html>
  );
}
