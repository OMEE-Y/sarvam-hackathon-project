'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Toggles } from '@/components/Toggles';
import { Family } from '@/components/views/Family';
import { Write } from '@/components/views/Write';
import { Inbox } from '@/components/views/Inbox';
import { Live } from '@/components/views/Live';
import { Read } from '@/components/views/Read';
import { Ideas } from '@/components/views/Ideas';
import { Memories } from '@/components/views/Memories';
import { api } from '@/lib/client/api';

const TABS = [
  ['family', 'परिवार', 'M3 11l9-7 9 7M5 10v10h14V10M9 20v-4a3 3 0 016 0v4'],
  ['write', 'लिखिए', 'M3 6h18v12H3zM3 7l9 7 9-7'],
  ['inbox', 'डाक', 'M4 4h16v16H4zM4 14h5l1 3h4l1-3h5'],
  [
    'live',
    'साथ',
    'M7 10a3 3 0 100-6 3 3 0 000 6zM17 10a3 3 0 100-6 3 3 0 000 6zM2 20c0-7 10-7 10 0M12 20c0-7 10-7 10 0',
  ],
  ['read', 'पढ़िए', 'M6 3h12v15a3 3 0 01-3 3H6zM9 8h6M9 12h6M9 16h3'],
  ['ideas', 'बात', 'M4 5h16v11H11l-5 4v-4H4zM8 10h8'],
  [
    'memories',
    'यादें',
    'M3 14h18c-1 5-5 6-9 6s-8-1-9-6zM12 4c4 4 2 8 0 8s-4-4 0-8z',
  ],
] as const;

type TabId = (typeof TABS)[number][0];

const onHash = (f: () => void) => {
  window.addEventListener('hashchange', f);
  return () => window.removeEventListener('hashchange', f);
};

export default function AppPage() {
  // null on the server, so saved data is only read in the browser.
  const hash = useSyncExternalStore(
    onHash,
    () => location.hash,
    () => null
  );
  const [banner, setBanner] = useState('');

  useEffect(() => {
    let alive = true;
    api<{ demo: boolean; ready: boolean }>('health')
      .then(h => {
        if (!alive) return;
        setBanner(
          h.demo
            ? 'DEMO MODE: replies are fake and nothing is coming from Sarvam.'
            : h.ready
              ? ''
              : 'The server has no SARVAM_API_KEY. Add it to .env and restart.'
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const [name, query] = (hash ?? '').slice(1).split('?');
  const view: TabId = (TABS.some(t => t[0] === name) ? name : 'family') as TabId;
  const to = new URLSearchParams(query).get('to') ?? undefined;

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [view]);

  function renderView() {
    if (hash === null) {
      return (
        <div className="py-12 text-center text-sm font-medium text-muted">
          खुल रहा है… Loading
        </div>
      );
    }
    switch (view) {
      case 'write':
        return <Write key={to} to={to} />;
      case 'inbox':
        return <Inbox />;
      case 'live':
        return <Live />;
      case 'read':
        return <Read />;
      case 'ideas':
        return <Ideas key={to} to={to} />;
      case 'memories':
        return <Memories />;
      default:
        return <Family />;
    }
  }

  return (
    <div className="min-h-dvh">
      <div className="toran" aria-hidden="true" />

      <header className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-2.5">
        <Link
          href="/"
          className="flex items-baseline gap-2 font-display text-2xl text-sindoor transition-opacity hover:opacity-90 sm:text-3xl"
        >
          <span>चिट्ठी</span>
          <span className="font-sans text-sm font-semibold tracking-wide text-neela sm:text-base">
            Chitthi
          </span>
        </Link>
        <Toggles />
      </header>

      <nav
        aria-label="Sections"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-7 border-t-4 border-double border-genda bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur-xs md:sticky md:top-2 md:z-30 md:mx-auto md:max-w-3xl md:rounded-2xl md:border-2 md:border-genda md:p-1 md:shadow-sm"
      >
        {TABS.map(([id, label, path]) => {
          const active = view === id;
          return (
            <a
              key={id}
              href={`#${id}`}
              aria-current={active ? 'page' : undefined}
              className={`flex min-w-0 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors sm:text-xs md:rounded-xl md:py-1.5 ${
                active
                  ? 'bg-gradient-to-b from-[#8e1f4f] to-[#3b1c6e] font-semibold text-[#ffe3a3]'
                  : 'text-ink/80 hover:bg-black/5 hover:text-ink'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="size-5 shrink-0 fill-none stroke-current sm:size-6"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={path} />
              </svg>
              <span className="w-full truncate px-0.5 text-center leading-tight">
                {label}
              </span>
            </a>
          );
        })}
      </nav>

      <main id="main" className="mx-auto max-w-3xl px-4 pb-28 pt-4 sm:pt-5 md:pb-12">
        {banner && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-black/15 bg-genda px-4 py-2.5 text-xs font-medium text-[#221700] shadow-2xs sm:text-sm"
          >
            {banner}
          </div>
        )}
        {renderView()}
      </main>
    </div>
  );
}