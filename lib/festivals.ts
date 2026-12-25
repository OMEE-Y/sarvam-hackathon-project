export type Festival = {
  id: string;
  hi: string;
  en: string;
  draft: string;
  colors: [string, string];
};

export const FESTIVALS = [
  {
    id: 'yaad',
    hi: 'याद आई',
    en: 'Missing you',
    draft: 'I was thinking about you today. How are you? I want to hear your voice soon.',
    colors: ['#8e1f4f', '#3b1c6e'],
  },
  {
    id: 'diwali',
    hi: 'दिवाली',
    en: 'Diwali',
    draft: 'Happy Diwali! I miss lighting diyas with you. May the house be full of light and sweets.',
    colors: ['#9a3412', '#581c87'],
  },
  {
    id: 'holi',
    hi: 'होली',
    en: 'Holi',
    draft: 'Happy Holi! I remember the colours and gujiya at home. Have a joyful day.',
    colors: ['#be185d', '#1d4ed8'],
  },
  {
    id: 'eid',
    hi: 'ईद',
    en: 'Eid',
    draft: 'Eid Mubarak! Sending you love and prayers. Save some seviyan for me.',
    colors: ['#065f46', '#134e4a'],
  },
  {
    id: 'christmas',
    hi: 'क्रिसमस',
    en: 'Christmas',
    draft: 'Merry Christmas! Wishing our home warmth, cake and laughter.',
    colors: ['#991b1b', '#14532d'],
  },
  {
    id: 'pongal',
    hi: 'पोंगल · संक्रांति',
    en: 'Pongal / Sankranti',
    draft: 'Happy Pongal and Sankranti! May the harvest bring plenty to our family.',
    colors: ['#a16207', '#9a3412'],
  },
  {
    id: 'onam',
    hi: 'ओणम',
    en: 'Onam',
    draft: 'Happy Onam! I wish I could share the sadya with you today.',
    colors: ['#166534', '#854d0e'],
  },
  {
    id: 'ganesh',
    hi: 'गणेश चतुर्थी',
    en: 'Ganesh Chaturthi',
    draft: 'Ganpati Bappa Morya! Please take darshan for me and keep a modak aside.',
    colors: ['#c2410c', '#9d174d'],
  },
  {
    id: 'newyear',
    hi: 'नया साल',
    en: 'New Year',
    draft: 'Happy New Year! This year my resolution is to call you more often.',
    colors: ['#1e3a8a', '#6b21a8'],
  },
  {
    id: 'birthday',
    hi: 'जन्मदिन',
    en: 'Birthday',
    draft: 'Happy birthday! I am so lucky to have you. May you stay healthy and smiling.',
    colors: ['#9d174d', '#7c2d12'],
  },
] as const satisfies readonly Festival[];

export type FestivalId = (typeof FESTIVALS)[number]['id'];

export const FESTIVAL_IDS = FESTIVALS.map(f => f.id) as [FestivalId, ...FestivalId[]];

export const festival = (id?: string): Festival =>
  FESTIVALS.find(f => f.id === id) ?? FESTIVALS[0];