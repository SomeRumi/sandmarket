import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';
import { Toaster } from 'react-hot-toast';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: { default: 'SandMarket — S&box Secondary Market', template: '%s | SandMarket' },
  description: 'Buy and sell S&box cosmetics for real money. Peer-to-peer marketplace with instant payouts.',
  keywords: ['sbox', 'sandbox', 'cosmetics', 'marketplace', 'skins', 'trade'],
  openGraph: {
    title: 'SandMarket',
    description: 'The premier secondary market for S&box cosmetics.',
    type: 'website',
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans`}>
        <Providers>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: {
                background: 'rgb(14 14 26)',
                color: 'rgb(248 248 255)',
                border: '1px solid rgb(30 30 66)',
                borderRadius: '10px',
              },
              success: { iconTheme: { primary: 'rgb(60 200 120)', secondary: 'rgb(5 5 10)' } },
              error: { iconTheme: { primary: 'rgb(220 60 60)', secondary: 'rgb(5 5 10)' } },
            }}
          />
        </Providers>
      </body>
    </html>
  );
}
