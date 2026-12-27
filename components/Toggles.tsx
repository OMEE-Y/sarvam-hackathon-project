'use client';

import { useSyncExternalStore } from 'react';
import { Moon, Sun } from '@phosphor-icons/react';

const subs = new Set<() => void>();
let listening = false;
const getServerSnapshot = () => false;

function notify() {
  subs.forEach(fn => fn());
}

function handleStorage(e: StorageEvent) {
  if (e.key === 'chitthi-dark') {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', e.newValue === '1');
    }
    notify();
  }
}

const subscribe = (f: () => void) => {
  subs.add(f);
  if (typeof window !== 'undefined' && !listening) {
    window.addEventListener('storage', handleStorage);
    listening = true;
  }
  return () => {
    subs.delete(f);
    if (subs.size === 0 && typeof window !== 'undefined' && listening) {
      window.removeEventListener('storage', handleStorage);
      listening = false;
    }
  };
};

function useDarkMode() {
  return useSyncExternalStore(
    subscribe,
    () =>
      typeof document !== 'undefined'
        ? document.documentElement.classList.contains('dark')
        : false,
    getServerSnapshot
  );
}

function flipDark() {
  if (typeof document === 'undefined') return;
  const on = document.documentElement.classList.toggle('dark');
  try {
    localStorage.setItem('chitthi-dark', on ? '1' : '0');
  } catch {}
  notify();
}

export function Toggles() {
  const dark = useDarkMode();

  return (
    <div className="flex gap-2">
      <button
        type="button"
        className="btn btn-icon"
        aria-pressed={dark}
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={dark ? 'Light mode' : 'Dark mode'}
        onClick={flipDark}
      >
        {dark ? (
          <Sun className="size-5" weight="bold" aria-hidden="true" />
        ) : (
          <Moon className="size-5" weight="bold" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}