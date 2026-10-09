import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { CloudProvider } from '@/context/CloudContext';

const inter = Inter({
  variable: '--font-sans',
  subsets: ['latin'],
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'CloudLab Console — Simulated AWS Cloud Environment',
  description:
    'A stateful simulated AWS cloud management laboratory featuring IAM, S3 storage, STS, CloudTrail audit stream, and active containment controls.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="bg-[#0b0f19] text-slate-100 font-sans min-h-screen antialiased selection:bg-amber-500/30 selection:text-amber-200">
        <CloudProvider>{children}</CloudProvider>
      </body>
    </html>
  );
}
