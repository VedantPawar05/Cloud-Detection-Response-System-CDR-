import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CDR System | Cloud Detection & Response",
  description: "AI-powered Cloud Detection and Response system with real-time telemetry correlation and autonomous incident investigation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark bg-[#0A0A0B] text-[#EDEDEF]">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap"
        />
      </head>
      <body className="min-h-screen bg-[#0A0A0B] text-[#EDEDEF] antialiased">
        {children}
      </body>
    </html>
  );
}
