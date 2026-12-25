'use client';
import { toSamples, encodeWav, split } from './audio';
import { getAudio, putAudio } from './store';
import type { Lang } from '../languages';

export async function api<T = any>(path: string, payload?: unknown, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api/${path}`, payload
    ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), ...init }
    : init).catch(() => { throw new Error('No internet, or the server is not running.'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

export const toB64 = (blob: Blob) => new Promise<string>((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1] ?? '');
  r.onerror = () => no(r.error);
  r.readAsDataURL(blob);
});
export const fromB64 = (b64: string, mime: string) => new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: mime });
export const wavBlob = (samples: Float32Array) => new Blob([encodeWav(samples) as BlobPart], { type: 'audio/wav' });

export async function transcribe(blob: Blob, language: Lang | 'unknown' = 'unknown') {
  const samples = await toSamples(blob);
  if (samples.length < 8000) throw new Error('Recording is too short.');
  const texts: string[] = [];
  let detected: Lang | null = null;
  for (const piece of split(samples)) {
    const r: { transcript: string; language: Lang | null } = await api('stt', { audio: await toB64(wavBlob(piece)), language: detected ?? language });
    detected ??= r.language;
    texts.push(r.transcript);
  }
  const text = texts.join(' ').trim();
  if (!text) throw new Error('Could not hear any words. Try again, a bit louder.');
  return { text, language: detected };
}

export const translate = async (text: string, source: Lang | null | 'auto', target: Lang, extra: { tone?: string; gender?: string } = {}) =>
  source === target ? text : (await api<{ text: string }>('translate', { text, source: source ?? 'auto', target, ...extra })).text;

/** Text to speech with an on-device cache, so replays cost no credits. */
export async function speak(text: string, language: Lang, speaker = 'priya', pace = 1) {
  const raw = new TextEncoder().encode([text, language, speaker, pace].join('|'));
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw))].map(x => x.toString(16).padStart(2, '0')).join('');
  const cached = await getAudio(hash);
  if (cached) return cached;
  const r = await api<{ audio: string; mime: string }>('tts', { text: text.slice(0, 2500), language, speaker, pace });
  const blob = fromB64(r.audio, r.mime);
  await putAudio(hash, blob);
  return blob;
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
