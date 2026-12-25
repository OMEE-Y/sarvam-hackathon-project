'use client';
// Family data stays in this browser. Records in localStorage, audio in IndexedDB.
import { useSyncExternalStore } from 'react';
import type { Lang } from '../languages';

export type Member = {
  id: string;
  name: string;
  relation: string;
  lang: Lang;
  voice: string;
  phone: string;
  every: number;
  birthday: string;
  notes: string;
  lastCalled?: number;
};
export type SentLetter = {
  id: string;
  to: string;
  lang: Lang;
  text: string;
  at: number;
  shareId?: string;
  token?: string;
};
export type Story = {
  id: string;
  teller: string;
  lang: Lang;
  text: string;
  title: string;
  summary: string;
  tags: string[];
  at: number;
};
export type Profile = { name: string; lang: Lang; gender: 'Male' | 'Female' };
export type Db = {
  profile: Profile;
  family: Member[];
  letters: SentLetter[];
  stories: Story[];
  calls: { who: string; at: number }[];
};

const KEY = 'chitthi';
const blank: Db = {
  profile: { name: '', lang: 'hi-IN', gender: 'Male' },
  family: [],
  letters: [],
  stories: [],
  calls: [],
};
let cache: Db | null = null;
const subs = new Set<() => void>();

function read(): Db {
  if (typeof window === 'undefined') return blank;
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    cache = {
      ...blank,
      ...raw,
      profile: { ...blank.profile, ...(raw?.profile ?? {}) },
      family: Array.isArray(raw?.family) ? raw.family : [],
      letters: Array.isArray(raw?.letters) ? raw.letters : [],
      stories: Array.isArray(raw?.stories) ? raw.stories : [],
      calls: Array.isArray(raw?.calls) ? raw.calls : [],
    };
  } catch {
    cache = { ...blank, profile: { ...blank.profile } };
  }
  return cache!;
}

export function update(fn: (db: Db) => Db) {
  if (typeof window === 'undefined') return;
  const next = fn(read());
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    throw new Error('Browser storage is full or blocked. Export a backup and clear old letters.');
  }
  cache = next;
  subs.forEach(f => f());
}

function subscribe(f: () => void) {
  subs.add(f);
  if (typeof window === 'undefined') return () => subs.delete(f);

  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      subs.forEach(fn => fn());
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    subs.delete(f);
    window.removeEventListener('storage', onStorage);
  };
}

export const useDb = () => useSyncExternalStore(subscribe, read, () => blank);

export const uid = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);

const idb = () =>
  new Promise<IDBDatabase>((ok, no) => {
    if (typeof indexedDB === 'undefined') return no(new Error('IndexedDB unavailable'));
    const r = indexedDB.open('chitthi-audio', 1);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains('a')) {
        r.result.createObjectStore('a');
      }
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  try {
    const d = await idb();
    return await new Promise<T>((ok, no) => {
      const t = d.transaction('a', mode);
      const req = fn(t.objectStore('a'));
      t.oncomplete = () => {
        d.close();
        ok(req.result);
      };
      t.onerror = () => {
        d.close();
        no(t.error);
      };
      t.onabort = () => {
        d.close();
        no(t.error ?? new Error('IndexedDB transaction aborted'));
      };
    });
  } catch {
    return null;
  }
}

export const putAudio = (id: string, blob: Blob) => tx('readwrite', s => s.put(blob, id));
export const getAudio = (id: string) => tx<Blob>('readonly', s => s.get(id));
export const delAudio = (id: string) => tx('readwrite', s => s.delete(id));