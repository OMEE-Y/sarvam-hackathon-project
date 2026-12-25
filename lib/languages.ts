export const LANGS = [
  { code: 'hi-IN', native: 'हिन्दी', name: 'Hindi' },
  { code: 'mr-IN', native: 'मराठी', name: 'Marathi' },
  { code: 'ta-IN', native: 'தமிழ்', name: 'Tamil' },
  { code: 'te-IN', native: 'తెలుగు', name: 'Telugu' },
  { code: 'kn-IN', native: 'ಕನ್ನಡ', name: 'Kannada' },
  { code: 'ml-IN', native: 'മലയാളം', name: 'Malayalam' },
  { code: 'bn-IN', native: 'বাংলা', name: 'Bengali' },
  { code: 'gu-IN', native: 'ગુજરાતી', name: 'Gujarati' },
  { code: 'pa-IN', native: 'ਪੰਜਾਬੀ', name: 'Punjabi' },
  { code: 'od-IN', native: 'ଓଡ଼ିଆ', name: 'Odia' },
  { code: 'en-IN', native: 'English', name: 'English' },
] as const;

export type Lang = (typeof LANGS)[number]['code'];

export const LANG_CODES = LANGS.map(l => l.code) as [Lang, ...Lang[]];

export const langName = (c: string) => LANGS.find(l => l.code === c)?.name ?? 'Hindi';

export const langNative = (c: string) => LANGS.find(l => l.code === c)?.native ?? c;

export type Voice = {
  id: string;
  label: string;
  only?: Lang;
};

const v3 = (id: string, who: string): Voice => ({
  id,
  label: `${id[0].toUpperCase()}${id.slice(1)} (${who})`,
});

const v4 = (id: string, label: string, only: Lang): Voice => ({
  id,
  label: `${label} · v4 Flash`,
  only,
});

// v3 names work in every language. v4 Flash personas are listed only where the ID is published in Sarvam's docs.
export const VOICES = [
  v3('priya', 'female'),
  v3('ritu', 'female'),
  v3('kavya', 'female'),
  v3('roopa', 'female'),
  v3('shubh', 'male'),
  v3('aditya', 'male'),
  v3('anand', 'male'),
  v3('mani', 'male'),
  v4('roopa_hi_companion', 'Roopa, warm companion', 'hi-IN'),
  v4('ishita_hi_devotional', 'Ishita, devotional', 'hi-IN'),
  v4('aditya_hi_conversational', 'Aditya, conversational', 'hi-IN'),
  v4('anand_hi_documentary', 'Anand, storyteller', 'hi-IN'),
  v4('sanchita_en_companion', 'Sanchita, warm companion', 'en-IN'),
] as const satisfies readonly Voice[];

export type VoiceId = (typeof VOICES)[number]['id'];

export const VOICE_IDS = VOICES.map(v => v.id) as [VoiceId, ...VoiceId[]];

export const voicesFor = (lang: string): Voice[] =>
  VOICES.filter(v => !v.only || v.only === lang);

export const safeVoice = (voice: string, lang: string): VoiceId =>
  (voicesFor(lang).some(v => v.id === voice) ? voice : 'priya') as VoiceId;