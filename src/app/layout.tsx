import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { AmbientBackdrop } from '@/components/glass/AmbientBackdrop';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
  weight: ['400', '500', '600', '700'],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  weight: ['400', '500', '600'],
});

export const metadata: Metadata = {
  title: 'PulseWatch — Website & API Uptime Monitoring',
  description:
    'Precision uptime monitoring, response latency telemetry, automatic incident tracking, and shareable public status pages. Crafted by Rasya.',
  authors: [{ name: 'Rasya' }],
  creator: 'Rasya',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans antialiased selection:bg-sky-200/70 selection:text-slate-900">
        <AmbientBackdrop />
        {children}
      </body>
    </html>
  );
}
