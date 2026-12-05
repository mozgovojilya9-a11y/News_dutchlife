import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Suspense } from 'react';
import { Nav } from '@/components/Nav';

const inter = Inter({ variable: '--font-inter', subsets: ['latin', 'cyrillic'] });

export const metadata: Metadata = {
  title: 'Новостная кухня',
  description: 'Темы и сценарии для новостных TikTok-роликов',
};

export const viewport: Viewport = {
  themeColor: '#0b0b0f',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ru" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <Suspense>
          <Nav />
        </Suspense>
      </body>
    </html>
  );
}
