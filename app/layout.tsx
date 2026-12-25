import type { Metadata, Viewport } from 'next';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/600.css';
import '@fontsource/rozha-one/400.css';
import '@fontsource/kalam/400.css';
import './globals.css';
import { Toaster } from '@/components/ui';

export const metadata: Metadata = {
  title: 'चिट्ठी Chitthi: speak yours, they hear theirs',
  description:
    'Voice letters and two-way conversations across Indian languages, built with Sarvam AI.',
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

// Runs before paint so there is no flash of the wrong theme or text scale.
const boot = `try{var d=localStorage.getItem('chitthi-dark');var prefersDark=typeof matchMedia==='function'&&matchMedia('(prefers-color-scheme: dark)').matches;if(d==='1'||(d===null&&prefersDark)){document.documentElement.classList.add('dark')}if(localStorage.getItem('chitthi-big')==='1'){document.documentElement.classList.add('big')}}catch(e){}`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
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