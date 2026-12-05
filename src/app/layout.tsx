import type { Metadata } from 'next';
import { IBM_Plex_Sans_Arabic, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  variable: '--font-ibm-arabic',
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: '--font-ibm-mono',
  subsets: ['latin'],
  weight: ['400', '500'],
});

export const metadata: Metadata = {
  title: 'ArchFlow Studio — AI Architectural Node Workflow',
  description:
    'Node-based AI architectural visualization workflow studio with typed ports, preset prompts, real cloud synthesis, and before/after comparison.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      className={`${ibmPlexSansArabic.variable} ${ibmPlexMono.variable} dark h-full antialiased`}
    >
      <body className="h-full bg-[var(--af-canvas-bg)] text-[var(--af-text)] font-sans overflow-hidden transition-colors duration-150">
        {children}
      </body>
    </html>
  );
}
