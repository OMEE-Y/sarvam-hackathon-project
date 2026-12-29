// Every Sarvam API call lives here. Docs: https://docs.sarvam.ai
import { ApiError } from './http';
import { apiKey, isDemo } from './env';
import * as demo from './demo';
import type { Lang } from '../languages';

const BASE = 'https://api.sarvam.ai';
const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);
const MAX_ATTEMPTS = 2;
const TOTAL_BUDGET_MS = 50_000;
const LOOP_BUDGET_MS = 52_000;
const MIN_CHUNK_WINDOW_MS = 2_500;

const FRIENDLY: Record<number, string> = {
  402: 'Sarvam credits are over. Add credits on the Indus dashboard.',
  403: 'Sarvam rejected the API key. Check SARVAM_API_KEY.',
  429: 'Sarvam is busy. Wait a few seconds and try again.',
};

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (ms <= 0) {
      resolve();
      return;
    }
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException('Timed out', 'TimeoutError'));
      return;
    }
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException('Timed out', 'TimeoutError'));
    };
    const cleanup = () => signal?.removeEventListener('abort', onAbort);
    signal?.addEventListener('abort', onAbort, { once: true });
  });

async function call(
  path: string,
  init: RequestInit | (() => RequestInit) = {}
): Promise<any> {
  const budgetSignal = AbortSignal.timeout(TOTAL_BUDGET_MS);
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastError: unknown;

  const remainingMs = () => deadline - Date.now();
  const isBudgetError = (err: unknown) =>
    budgetSignal.aborted ||
    (err instanceof DOMException &&
      (err.name === 'TimeoutError' || err.name === 'AbortError'));

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const left = remainingMs();
    if (left <= 0 || budgetSignal.aborted) {
      throw new ApiError(504, 'Sarvam took too long to respond. Try again.');
    }

    const resolvedInit = typeof init === 'function' ? init() : init;
    const attemptSignal = AbortSignal.any([budgetSignal, AbortSignal.timeout(left)]);
    let res: Response;

    try {
      res = await fetch(BASE + path, {
        ...resolvedInit,
        cache: 'no-store',
        signal: attemptSignal,
        headers: {
          'api-subscription-key': apiKey(),
          ...(resolvedInit.headers as Record<string, string> | undefined),
        },
      });
    } catch (err) {
      if (isBudgetError(err)) {
        lastError = new ApiError(504, 'Sarvam took too long to respond. Try again.');
        if (budgetSignal.aborted || remainingMs() <= 0) {
          throw lastError;
        }
      } else {
        lastError = new ApiError(
          502,
          'Could not reach Sarvam. Check your network and try again.'
        );
      }
      if (attempt < MAX_ATTEMPTS && remainingMs() > 150) {
        try {
          await sleep(Math.min(700 * attempt, remainingMs()), budgetSignal);
          continue;
        } catch {
          throw new ApiError(504, 'Sarvam took too long to respond. Try again.');
        }
      }
      throw lastError;
    }

    const data: any = await res.json().catch(() => ({}));
    if (res.ok) return data;

    if (RETRYABLE_STATUSES.has(res.status) && attempt < MAX_ATTEMPTS && remainingMs() > 150) {
      try {
        await sleep(Math.min(800 * attempt, remainingMs()), budgetSignal);
        continue;
      } catch {
        throw new ApiError(504, 'Sarvam took too long to respond. Try again.');
      }
    }

    const detail =
      data?.error?.message ?? data?.detail ?? data?.message ?? `Sarvam error ${res.status}`;
    // 401/403 would look like the visitor's fault, so report them as a server problem.
    throw new ApiError(
      res.status === 401 || res.status === 403 ? 502 : res.status,
      FRIENDLY[res.status] ?? String(detail)
    );
  }

  throw lastError instanceof Error
    ? lastError
    : new ApiError(502, 'Could not reach Sarvam. Try again.');
}

const post = (b: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(b),
});

/**
- Strips Markdown, raw URLs, and formatting symbols so TTS reads natural words
- instead of spelling out symbols or links.
 */
export function sanitizeSpokenText(input: string): string {
  return input
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/[*_~|#\\]+/g, ' ')
    .replace(/[ \t]+([.,!?;:।॥])/g, '$1')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function clampPace(pace: number): number {
  if (!Number.isFinite(pace)) return 1.0;
  return Math.min(2.0, Math.max(0.5, pace));
}

/** Split long text at sentence ends, including the Devanagari danda. */
export function chunk(text: string, max: number): string[] {
  const out: string[] = [];
  let rest = text.trim();
  while (rest.length > max) {
    const head = rest.slice(0, max);
    let cut = -1;
    for (const m of head.matchAll(/[.!?।॥\n]/g)) {
      if (m.index !== undefined) cut = m.index + 1;
    }
    if (cut < max / 3) cut = head.lastIndexOf(' ') + 1;
    if (cut <= 0) cut = max;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

function normalizeMime(mimeType: string): string {
  const base = mimeType.split(';')[0]?.trim().toLowerCase() ?? '';
  return base || 'audio/wav';
}

function fileNameForMime(mimeType: string): string {
  const normalized = normalizeMime(mimeType);
  if (normalized.includes('webm')) return 'clip.webm';
  if (normalized.includes('ogg')) return 'clip.ogg';
  if (normalized.includes('mp4') || normalized.includes('m4a') || normalized.includes('aac')) {
    return 'clip.m4a';
  }
  if (normalized.includes('mpeg') || normalized.includes('mp3')) return 'clip.mp3';
  return 'clip.wav';
}

export async function speechToText(
  audio: string,
  language: string,
  mimeType = 'audio/wav'
): Promise<{ transcript: string; language: string | null }> {
  if (isDemo()) return demo.stt();
  const dataUrlMatch = /^data:([^;]+);base64,(.+)$/s.exec(audio.trim());
  const resolvedMime = normalizeMime(dataUrlMatch?.[1] || mimeType || 'audio/wav');
  const cleanBase64 = dataUrlMatch
    ? dataUrlMatch[2]
    : audio.includes(',')
      ? audio.split(',')[1]
      : audio;

  const buffer = Buffer.from(cleanBase64, 'base64');
  const fileName = fileNameForMime(resolvedMime);

  const d = await call('/speech-to-text', () => {
    const form = new FormData();
    form.append('file', new Blob([buffer], { type: resolvedMime }), fileName);
    form.append('model', 'saaras:v3');
    form.append('mode', 'transcribe');
    form.append('language_code', language);
    return { method: 'POST', body: form };
  });

  return {
    transcript: typeof d?.transcript === 'string' ? d.transcript : '',
    language: d?.language_code ?? (language === 'unknown' ? null : language),
  };
}

export async function translate(o: {
  text: string;
  source?: string;
  target: Lang;
  tone?: string;
  gender?: string;
}): Promise<string> {
  const trimmed = o.text.trim();
  if (!trimmed) return '';
  const source = o.source ?? 'auto';
  if (source === o.target) return trimmed;
  if (isDemo()) return demo.translate(trimmed, o.target);

  const parts: string[] = [];
  const pieces = chunk(trimmed, 1000);
  const loopDeadline = Date.now() + LOOP_BUDGET_MS;

  for (let i = 0; i < pieces.length; i++) {
    const input = pieces[i];
    if (i > 0 && loopDeadline - Date.now() < MIN_CHUNK_WINDOW_MS) {
      parts.push(input);
      continue;
    }
    try {
      const d = await call('/translate', () =>
        post({
          input,
          source_language_code: source,
          target_language_code: o.target,
          model: 'mayura:v1',
          mode: o.tone ?? 'modern-colloquial',
          speaker_gender: o.gender,
        })
      );
      parts.push(typeof d?.translated_text === 'string' ? d.translated_text : '');
    } catch (e) {
      // With auto-detect the text may already be in the target language. Keep it as it is.
      if (
        source === 'auto' &&
        e instanceof ApiError &&
        e.status === 400 &&
        /same|different/i.test(e.message)
      ) {
        parts.push(input);
      } else if (i > 0 && e instanceof ApiError && e.status === 504) {
        parts.push(input);
      } else {
        throw e;
      }
    }
  }
  return parts.join(' ').trim();
}

export async function transliterate(
  text: string,
  source: Lang,
  target: Lang
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (source === target) return trimmed;
  if (isDemo()) return `[demo romanised] ${trimmed}`;

  const parts: string[] = [];
  const pieces = chunk(trimmed, 1000);
  const loopDeadline = Date.now() + LOOP_BUDGET_MS;

  for (let i = 0; i < pieces.length; i++) {
    const input = pieces[i];
    if (i > 0 && loopDeadline - Date.now() < MIN_CHUNK_WINDOW_MS) {
      parts.push(input);
      continue;
    }
    const d = await call('/transliterate', () =>
      post({ input, source_language_code: source, target_language_code: target })
    );
    parts.push(typeof d?.transliterated_text === 'string' ? d.transliterated_text : '');
  }
  return parts.join(' ').trim();
}

export async function textToSpeech(
  text: string,
  language: Lang,
  speaker: string,
  pace: number
): Promise<{ audio: string; mime: string }> {
  if (isDemo()) return demo.tts();
  const cleanText = sanitizeSpokenText(text);
  if (!cleanText) {
    throw new ApiError(400, 'No speakable text provided.');
  }

  const model = speaker.includes('_') ? 'bulbul:v4-flash' : 'bulbul:v3';
  const safePace = clampPace(pace);
  const buffers: Buffer[] = [];
  const pieces = chunk(cleanText, 2500);
  const loopDeadline = Date.now() + LOOP_BUDGET_MS;

  for (let i = 0; i < pieces.length; i++) {
    const part = pieces[i];
    if (i > 0 && loopDeadline - Date.now() < MIN_CHUNK_WINDOW_MS) {
      break;
    }
    const d = await call('/text-to-speech', () =>
      post({
        text: part,
        language_code: language,
        model,
        speaker,
        pace: safePace,
        output_audio_codec: 'mp3',
      })
    );
    const clip = d?.audios?.[0];
    if (typeof clip !== 'string' || !clip) {
      throw new ApiError(502, 'Sarvam returned empty audio.');
    }
    buffers.push(Buffer.from(clip, 'base64'));
  }

  if (buffers.length === 0) {
    throw new ApiError(504, 'Sarvam took too long to generate audio. Try again.');
  }

  return { audio: Buffer.concat(buffers).toString('base64'), mime: 'audio/mpeg' };
}

export async function chat(
  messages: { role: string; content: string }[],
  task: string
): Promise<string> {
  if (isDemo()) return demo.chat(task);
  const d = await call('/v1/chat/completions', () =>
    post({
      model: 'sarvam-105b',
      messages,
      reasoning_effort: null,
      temperature: 0.6,
      max_tokens: 1200,
    })
  );
  return String(d?.choices?.[0]?.message?.content ?? '').trim();
}

export async function startScan(file: string, type: string, language: Lang): Promise<string> {
  if (isDemo()) return 'demo';
  const cleanBase64 = file.includes(',') ? file.split(',')[1] : file;
  const buffer = Buffer.from(cleanBase64, 'base64');
  const ext =
    type === 'application/pdf' ? 'page.pdf' : type === 'image/png' ? 'page.png' : 'page.jpg';

  const d = await call('/doc-ai/v1/job/digitise', () => {
    const form = new FormData();
    form.append('file', new Blob([buffer], { type }), ext);
    form.append('language', language);
    form.append('content_type', 'mixed');
    form.append('output_format', 'md');
    return { method: 'POST', body: form };
  });

  if (!d?.job_id) throw new ApiError(502, 'Sarvam did not start document scan.');
  return String(d.job_id);
}

function cleanExtractedText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/[ \t]+([.,!?;:।॥])/g, '$1')
    .trim();
}

export function blocksToText(r: any): string {
  const fromDocs = (r?.documents ?? [])
    .flatMap((doc: any) =>
      (doc?.pages ?? []).map((page: any) => {
        const blocks = Array.isArray(page?.blocks) ? page.blocks : [];
        const fromBlocks = [...blocks]
          .sort((a: any, b: any) => (a?.reading_order ?? 0) - (b?.reading_order ?? 0))
          .map((b: any) =>
            cleanExtractedText(String(b?.text ?? b?.content ?? b?.markdown ?? ''))
          )
          .filter(Boolean)
          .join('\n');

        if (fromBlocks) return fromBlocks;
        return cleanExtractedText(
          String(page?.text ?? page?.markdown ?? page?.content ?? '')
        );
      })
    )
    .filter(Boolean)
    .join('\n\n');

  if (fromDocs) return fromDocs;

  return cleanExtractedText(String(r?.text ?? r?.markdown ?? r?.content ?? ''));
}

export async function scanStatus(jobId: string): Promise<{ done: boolean; text?: string }> {
  if (isDemo()) return demo.scan();
  const s = await call(`/doc-ai/v1/job/${encodeURIComponent(jobId)}/status`);
  const status = String(s?.status ?? '').toLowerCase();
  if (status === 'completed' || status === 'partially_completed') {
    const res = await call(`/doc-ai/v1/job/${encodeURIComponent(jobId)}/results`);
    return { done: true, text: blocksToText(res) };
  }
  if (status === 'failed' || status === 'rejected') {
    throw new ApiError(422, 'Sarvam could not read this document. Try a clearer photo.');
  }
  return { done: false };
}