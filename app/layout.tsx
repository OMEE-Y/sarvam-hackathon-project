import type { Metadata, Viewport } from 'next';
import { Kalam, Mukta, Rozha_One } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui';

const mukta = Mukta({
  subsets: ['devanagari', 'latin'],
  weight: ['400', '600'],
  variable: '--font-mukta',
  display: 'swap',
});

const rozhaOne = Rozha_One({
  subsets: ['devanagari', 'latin'],
  weight: ['400'],
  variable: '--font-rozha-one',
  display: 'swap',
});

const kalam = Kalam({
  subsets: ['devanagari', 'latin'],
  weight: ['400'],
  variable: '--font-kalam',
  display: 'swap',
});

const SITE_URL = 'https://chitthi-voice.vercel.app/';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'चिट्ठी Chitthi: speak yours, they hear theirs',
    template: '%s | चिट्ठी Chitthi',
  },
  description:
    'Voice letters and two-way conversations across Indian languages, built with Sarvam AI.',
  applicationName: 'चिट्ठी Chitthi',
  keywords: [
    'Chitthi',
    'चिट्ठी',
    'voice letters',
    'Indian languages',
    'Sarvam AI',
    'multilingual voice',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'hi_IN',
    url: SITE_URL,
    siteName: 'चिट्ठी Chitthi',
    title: 'चिट्ठी Chitthi: speak yours, they hear theirs',
    description:
      'Voice letters and two-way conversations across Indian languages, built with Sarvam AI.',
    images: [
      {
        url: '/opengraph-image.png',
        width: 1200,
        height: 630,
        alt: 'चिट्ठी Chitthi — Voice letters across Indian languages',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'चिट्ठी Chitthi: speak yours, they hear theirs',
    description:
      'Voice letters and two-way conversations across Indian languages, built with Sarvam AI.',
    images: ['/opengraph-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#09090b' },
  ],
};

// Runs before paint so there is no flash of the wrong theme or text scale.
const boot = `try{var d=localStorage.getItem('chitthi-dark');var prefersDark=typeof matchMedia==='function'&&matchMedia('(prefers-color-scheme: dark)').matches;if(d==='1'||(d===null&&prefersDark)){document.documentElement.classList.add('dark')}if(localStorage.getItem('chitthi-big')==='1'){document.documentElement.classList.add('big')}}catch(e){}`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="hi"
      data-scroll-behavior="smooth"
      className={`${mukta.variable} ${rozhaOne.variable} ${kalam.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased overflow-x-hidden">
        <script dangerouslySetInnerHTML={{ __html: boot }} />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3"
        >
          Skip to content
        </a>
        {children}
        <Toaster />
      </body>
    </html>
  );
}