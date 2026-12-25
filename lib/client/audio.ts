'use client';
import { getAudio, putAudio } from './store';
import type { Lang } from '../languages';

const RATE = 16000;
const DEFAULT_TIMEOUT_MS = 30_000;

export async function api<T = any>(path: string, payload?: unknown, init: RequestInit = {}): Promise<T> {
  const hasBody = payload !== undefined;
  const signal = init.signal ?? AbortSignal.timeout(DEFAULT_TIMEOUT_MS);

  const res = await fetch(
    `/api/${path}`,
    hasBody
      ? {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
          signal,
          ...init,
        }
      : { signal, ...init }
  ).catch(err => {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw new Error('No internet, or the server is not running.');
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

export const toB64 = (blob: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => {
      const result = String(r.result ?? '');
      ok(result.includes(',') ? result.split(',')[1] ?? '' : '');
    };
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });

export const fromB64 = (b64: string, mime: string) => {
  const clean = b64.replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
};

export const wavBlob = (samples: Float32Array) =>
  new Blob([encodeWav(samples) as BlobPart], { type: 'audio/wav' });

export async function transcribe(blob: Blob, language: Lang | 'unknown' = 'unknown') {
  const samples = await toSamples(blob);
  if (samples.length < 8000) throw new Error('Recording is too short.');
  const texts: string[] = [];
  let detected: Lang | null = null;
  for (const piece of split(samples)) {
    const r: { transcript: string; language: Lang | null } = await api('stt', {
      audio: await toB64(wavBlob(piece)),
      language: detected ?? language,
    });
    detected ??= r.language;
    texts.push(r.transcript);
  }
  const text = texts.join(' ').trim();
  if (!text) throw new Error('Could not hear any words. Try again, a bit louder.');
  return { text, language: detected };
}

export const translate = async (
  text: string,
  source: Lang | null | 'auto',
  target: Lang,
  extra: { tone?: string; gender?: string } = {}
) =>
  source === target
    ? text
    : (await api<{ text: string }>('translate', { text, source: source ?? 'auto', target, ...extra })).text;

/** Text to speech with an on-device cache, so replays cost no credits. */
export async function speak(text: string, language: Lang, speaker = 'priya', pace = 1) {
  const raw = new TextEncoder().encode([text, language, speaker, pace].join('|'));
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw))]
    .map(x => x.toString(16).padStart(2, '0'))
    .join('');
  const cached = await getAudio(hash);
  if (cached) return cached;
  const r = await api<{ audio: string; mime: string }>('tts', {
    text: text.slice(0, 2500),
    language,
    speaker,
    pace,
  });
  const blob = fromB64(r.audio, r.mime);
  await putAudio(hash, blob);
  return blob;
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** 16-bit mono WAV from float samples. */
export function encodeWav(samples: Float32Array, rate = RATE) {
  const v = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(v.buffer);
}

/** Saaras REST takes 30 s at most, so longer recordings are cut into 28 s pieces. */
export function split(samples: Float32Array, rate = RATE, seconds = 28) {
  const size = rate * seconds;
  const out: Float32Array[] = [];
  for (let i = 0; i < samples.length; i += size) out.push(samples.subarray(i, i + size));
  return out;
}

export async function toSamples(blob: Blob) {
  const ctx = new AudioContext();
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(buf.duration * RATE)), RATE);
    const src = off.createBufferSource();
    src.buffer = buf;
    src.connect(off.destination);
    src.start();
    return (await off.startRendering()).getChannelData(0);
  } finally {
    await ctx.close().catch(() => {});
  }
}

/** Start recording. Returns stop(), which resolves to the recorded Blob. */
export async function record({ maxSeconds = 120, onAuto }: { maxSeconds?: number; onAuto?: () => void } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Mic needs HTTPS or localhost.');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => {
    throw new Error('Mic permission was blocked. Allow it in the address bar.');
  });

  const stopTracks = () => stream.getTracks().forEach(t => t.stop());

  let rec: MediaRecorder;
  try {
    rec = new MediaRecorder(stream);
  } catch (err) {
    stopTracks();
    throw err;
  }

  const parts: Blob[] = [];
  rec.ondataavailable = e => {
    if (e.data.size > 0) parts.push(e.data);
  };

  let settled = false;
  const done = new Promise<Blob>((ok, no) => {
    rec.onstop = () => {
      stopTracks();
      if (!settled) {
        settled = true;
        ok(new Blob(parts, { type: rec.mimeType || 'audio/webm' }));
      }
    };
    rec.onerror = () => {
      stopTracks();
      if (!settled) {
        settled = true;
        no(new Error('Recording failed while capturing audio.'));
      }
    };
  });

  rec.start();
  const timer = setTimeout(() => {
    onAuto?.();
    if (rec.state !== 'inactive') rec.stop();
  }, maxSeconds * 1000);

  return () => {
    clearTimeout(timer);
    if (rec.state !== 'inactive') {
      rec.stop();
    } else {
      stopTracks();
    }
    return done;
  };
}

/** Days until this person is due for a call. Zero or less means call today. */
export function dueIn(p: { lastCalled?: number; every?: number }, now = Date.now()) {
  if (!p.lastCalled) return 0;
  return Math.ceil((p.lastCalled + (p.every || 7) * 864e5 - now) / 864e5);
}

export function birthdayIn(date: string, now = new Date()) {
  if (!date) return null;
  const [, m, d] = date.split('-').map(Number);
  if (!m || !d || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), m - 1, d);
  if (next < today) next = new Date(now.getFullYear() + 1, m - 1, d);
  return Math.round((next.getTime() - today.getTime()) / 864e5);
}

export function streak(times: number[], now = new Date()) {
  const set = new Set(times.map(t => new Date(t).toDateString()));
  const d = new Date(now);
  if (!set.has(d.toDateString())) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(d.toDateString())) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export async function postcard(text: string, to: string, colors: [string, string]) {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d');
  if (!x) throw new Error('Could not create canvas context.');

  await Promise.all([
    document.fonts.load('72px "Rozha One"', 'चिट्ठी'),
    document.fonts.load('48px Kalam', text),
  ]).catch(() => {});

  const g = x.createLinearGradient(0, 0, 1080, 1350);
  g.addColorStop(0, colors[0]);
  g.addColorStop(1, colors[1]);
  x.fillStyle = g;
  x.fillRect(0, 0, 1080, 1350);
  x.fillStyle = '#fbf4e4';
  x.fillRect(40, 40, 1000, 1270);
  x.fillStyle = colors[0];
  x.font = '72px "Rozha One", serif';
  x.fillText('चिट्ठी', 90, 160);
  x.font = '40px Mukta, sans-serif';
  x.fillText(`To: ${to}`, 90, 230);

  let size = 52;
  let lines: string[];
  do {
    x.font = `${size}px Kalam, Mukta, sans-serif`;
    lines = [''];
    for (const word of text.split(/\s+/)) {
      const test = `${lines.at(-1)} ${word}`.trim();
      if (x.measureText(test).width > 890 && lines.at(-1)) lines.push(word);
      else lines[lines.length - 1] = test;
    }
    size -= 3;
  } while (lines.length * (size + 3) * 1.55 > 950 && size > 18);

  x.fillStyle = '#2a2118';
  lines.forEach((l, i) => x.fillText(l, 90, 320 + i * (size + 3) * 1.55, 900));

  return new Promise<Blob>((ok, no) => {
    c.toBlob(b => {
      if (!b) return no(new Error('Could not export postcard image.'));
      ok(b);
    }, 'image/png');
  });
}