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

const base64 = (maxChars: number) =>
  z
    .string()
    .min(1, 'No file received')
    .max(maxChars, 'That file is too large')
    .refine(s => s.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(s), 'Corrupt file data');

const validBirthday = (d: string) => {
  if (!d) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const parsed = new Date(`${d}T00:00:00`);
  if (!Number.isFinite(parsed.getTime())) return false;
  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  return parsed <= endOfToday;
};

const validPhone = (p: string) => {
  if (!p) return true;
  if (!/^\+?[\d\s-]{10,17}$/.test(p)) return false;
  const digits = p.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
};

export const sttSchema = z.object({
  audio: base64(1_300_000),
  language: z.union([lang, z.literal('unknown')]).default('unknown'),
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
  type: z.enum(['application/pdf', 'image/jpeg', 'image/png'], { error: 'Use a JPG, PNG or PDF' }),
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

export const replySchema = z.object({
  audio: base64(1_300_000),
});

export const memberSchema = z.object({
  name: text(60),
  relation: z.string().trim().max(40),
  lang,
  voice,
  phone: z
    .string()
    .trim()
    .refine(validPhone, 'Enter a valid phone number, 10 digits or with country code'),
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