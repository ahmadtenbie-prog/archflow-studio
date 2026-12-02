import type { Metadata } from 'next';
import { Montserrat, Cairo } from 'next/font/google';
import './globals.css';

const montserrat = Montserrat({
  variable: '--font-montserrat',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const cairo = Cairo({
  variable: '--font-cairo',
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'ArchFlow Studio — AI Architectural Node Workflow',
  description:
    'Node-based AI architectural visualization workflow studio with typed ports, preset prompts, mock render synthesis, and before/after comparison.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${montserrat.variable} ${cairo.variable} dark h-full antialiased`}
    >
      <body className="h-full bg-[var(--af-canvas-bg)] text-[var(--af-text)] font-sans overflow-hidden select-none transition-colors duration-150">
        {children}
      </body>
    </html>
  );
}
