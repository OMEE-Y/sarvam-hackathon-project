'use client';

import { useSyncExternalStore } from 'react';

const subs = new Set<() => void>();
let listening = false;
const getServerSnapshot = () => false;

function notify() {
  subs.forEach(fn => fn());
}

function handleStorage(e: StorageEvent) {
  if (e.key === 'chitthi-dark' || e.key === 'chitthi-big') {
    if (typeof document !== 'undefined') {
      if (e.key === 'chitthi-dark') {
        document.documentElement.classList.toggle('dark', e.newValue === '1');
      } else if (e.key === 'chitthi-big') {
        document.documentElement.classList.toggle('big', e.newValue === '1');
      }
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

function useRootClass(name: string) {
  return useSyncExternalStore(
    subscribe,
    () =>
      typeof document !== 'undefined'
        ? document.documentElement.classList.contains(name)
        : false,
    getServerSnapshot
  );
}

function flip(name: string) {
  if (typeof document === 'undefined') return;
  const on = document.documentElement.classList.toggle(name);
  try {
    localStorage.setItem(`chitthi-${name}`, on ? '1' : '0');
  } catch {}
  notify();
}

export function Toggles() {
  const dark = useRootClass('dark');
  const big = useRootClass('big');

  return (
    <div className="flex gap-2">
      <button
        type="button"
        className="btn btn-icon"
        aria-pressed={big}
        aria-label="Larger text"
        title="Larger text"
        onClick={() => flip('big')}
      >
        अ+
      </button>
      <button
        type="button"
        className="btn btn-icon"
        aria-pressed={dark}
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={dark ? 'Light mode' : 'Dark mode'}
        onClick={() => flip('dark')}
      >
        {dark ? '☀' : '☾'}
      </button>
    </div>
  );
}