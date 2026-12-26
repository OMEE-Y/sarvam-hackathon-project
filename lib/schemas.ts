// One set of rules, used by the API and by the forms.
import { z } from 'zod';
import { LANG_CODES, VOICE_IDS } from './languages';
import { FESTIVAL_IDS } from './festivals';

const lang = z.enum(LANG_CODES, { error: 'Pick a supported language' });
const voice = z.enum(VOICE_IDS, { error: 'Pick a voice from the list' });

const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1, 'This cannot be empty')
    .max(max, `Keep it under ${max} characters`);

const cleanBase64 = (s: string) => {
  const trimmed = s.trim();
  const stripped = trimmed.includes(',') ? (trimmed.split(',')[1] ?? '') : trimmed;
  return stripped.replace(/\s+/g, '');
};

const base64 = (maxChars: number) =>
  z
    .string()
    .transform(cleanBase64)
    .refine(s => s.length > 0, 'No file received')
    .refine(s => s.length <= maxChars, 'That file is too large')
    .refine(
      s => s.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(s),
      'Corrupt file data'
    );

const optionalBase64 = (maxChars: number) =>
  z
    .string()
    .optional()
    .transform(s => {
      if (!s) return undefined;
      const cleaned = cleanBase64(s);
      return cleaned || undefined;
    })
    .refine(s => s === undefined || s.length <= maxChars, 'That file is too large')
    .refine(
      s => s === undefined || (s.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(s)),
      'Corrupt file data'
    );

const validBirthday = (d: string) => {
  if (!d) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const parsed = new Date(`${d}T00:00:00`);
  if (!Number.isFinite(parsed.getTime())) return false;
  const now = new Date();
  const endOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  );
  return parsed <= endOfToday;
};

const normalizePhone = (p: string) => {
  const trimmed = p.trim();
  if (!trimmed) return '';
  return trimmed.replace(/[\s\-()]/g, '').replace(/^(?:\+91|91|0)(?=\d{10}$)/, '');
};

const validPhone = (p: string) => {
  if (!p) return true;
  return /^\d{10}$/.test(p);
};

export const sttSchema = z.object({
  audio: base64(1_300_000),
  language: z.union([lang, z.literal('unknown')]).default('unknown'),
  mimeType: z.string().trim().max(80).optional(),
});

export const translateSchema = z.object({
  text: text(8000),
  source: z.union([lang, z.literal('auto')]).default('auto'),
  target: lang,
  tone: z.enum(['modern-colloquial', 'formal', 'code-mixed']).default('modern-colloquial'),
  gender: z.enum(['Male', 'Female']).optional(),
});

export const translitSchema = z.object({
  text: text(4000),
  source: lang,
  target: lang.default('en-IN'),
});

export const ttsSchema = z.object({
  text: text(2500),
  language: lang,
  speaker: voice.default('priya'),
  pace: z.number().min(0.5).max(2).default(1),
});

export const aiSchema = z.object({
  task: z.enum(['starters', 'story', 'polish', 'compose', 'replies', 'explain', 'ask']),
  text: z.string().max(4000).default(''),
  language: lang.default('hi-IN'),
  name: z.string().max(60).default(''),
  relation: z.string().max(40).default(''),
  notes: z.string().max(800).default(''),
  occasion: z.string().max(60).default(''),
});

export const scanSchema = z.object({
  file: base64(4_100_000),
  type: z.enum(['application/pdf', 'image/jpeg', 'image/png'], {
    error: 'Use a JPG, PNG or PDF',
  }),
  language: lang,
});

export const jobIdSchema = z.string().regex(/^[\w-]{1,100}$/, 'Bad job id');
export const letterIdSchema = z.string().regex(/^[\w-]{22}$/, 'Bad letter link');

export const letterSchema = z.object({
  text: text(2500),
  language: lang,
  speaker: voice,
  pace: z.number().min(0.5).max(2),
  from: text(40),
  to: text(60),
  senderLanguage: lang,
  festival: z.enum(FESTIVAL_IDS),
});

export const replySchema = z
  .object({
    audio: optionalBase64(1_300_000),
    mime: z.string().trim().max(80).optional(),
    mimeType: z.string().trim().max(80).optional(),
    text: z
      .string()
      .trim()
      .max(1500, 'Keep your reply under 1500 characters')
      .optional()
      .default(''),
    from: z.string().trim().max(60).optional(),
  })
  .refine(d => Boolean(d.audio || d.text), {
    message: 'Please record a voice reply or type a message.',
  });

export const memberSchema = z.object({
  name: text(60),
  relation: z.string().trim().max(40),
  lang,
  voice,
  phone: z
    .string()
    .transform(normalizePhone)
    .refine(validPhone, 'Enter a valid 10-digit phone number'),
  every: z.coerce
    .number()
    .int('Whole days only')
    .min(1, 'At least 1 day')
    .max(90, 'At most 90 days'),
  birthday: z
    .string()
    .trim()
    .refine(validBirthday, 'Enter a valid past or current date (YYYY-MM-DD)'),
  notes: z.string().trim().max(800),
});

export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Tell us your name so family knows who wrote').max(40),
  lang,
  gender: z.enum(['Male', 'Female']),
});