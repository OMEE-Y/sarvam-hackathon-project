import Link from 'next/link';
import { Toggles } from '@/components/Toggles';
import { LANGS } from '@/lib/languages';

type StepItem = {
  num: string;
  hi: string;
  en: string;
  desc: string;
};

type CardItem = {
  title: string;
  desc: string;
};

const STEPS: readonly StepItem[] = [
  {
    num: '१',
    hi: 'बोलिए',
    en: 'Speak',
    desc: 'Talk in Hindi, English or any supported language. Saaras writes it down.',
  },
  {
    num: '२',
    hi: 'बदलिए',
    en: 'Translate',
    desc: 'Mayura turns it into everyday Marathi, Tamil, Bengali and more.',
  },
  {
    num: '३',
    hi: 'भेजिए',
    en: 'Send',
    desc: 'Bulbul gives it a voice. Share a link, and they reply by speaking.',
  },
];

const FEATURES: readonly CardItem[] = [
  {
    title: 'Voice letter links',
    desc: 'They tap and listen. No app, no sign up.',
  },
  {
    title: 'Two-way replies',
    desc: 'They speak back, you read it in your language.',
  },
  {
    title: 'Live talk',
    desc: 'Two people, two languages, one phone.',
  },
  {
    title: 'Read it to me',
    desc: 'Photograph a letter or notice and hear it explained.',
  },
  {
    title: 'AI letter writer',
    desc: 'A few rough points become a warm letter.',
  },
  {
    title: 'Festival letters',
    desc: 'Diwali, Eid, Onam, Pongal, birthdays and more.',
  },
  {
    title: 'Memory book',
    desc: 'Keep elders’ stories in their own voice.',
  },
  {
    title: 'Call reminders',
    desc: 'Streaks, birthdays and calendar reminders.',
  },
];

const USES: readonly CardItem[] = [
  {
    title: 'Grandchildren',
    desc: 'Talk to Nani in her language, even if you never learned it.',
  },
  {
    title: 'Working away from home',
    desc: 'Send a two minute voice letter between shifts, and remember to call.',
  },
  {
    title: 'Two mother tongues',
    desc: 'Help in-laws and relatives understand each other.',
  },
  {
    title: 'Elders who find reading hard',
    desc: 'Hear a bank notice or wedding card in plain words.',
  },
  {
    title: 'Family history',
    desc: 'Record how Dada reached the city, before the story is lost.',
  },
  {
    title: 'Friends and teachers',
    desc: 'Thank someone in the language they feel at home in.',
  },
];

export default function Landing() {
  return (
    <>
      <div className="toran" aria-hidden="true" />
      <nav
        aria-label="Primary"
        className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2"
      >
        <span className="font-display text-2xl text-sindoor">चिट्ठी</span>
        <div className="flex items-center gap-2">
          <Toggles />
          <Link href="/app" className="btn btn-primary">
            खोलिए · Open
          </Link>
        </div>
      </nav>

      <main id="main" className="mx-auto max-w-5xl px-4">
        <header className="jharokha px-5 pb-12 pt-16 text-center">
          <div className="mandala" aria-hidden="true" />
          <div className="relative">
            <p className="text-[#ffe8b8]">॥ नमस्ते ॥</p>
            <h1 className="font-display text-4xl leading-tight text-[#ffd37a] sm:text-6xl">
              अपनी भाषा में बोलिए,
              <br />
              उनकी भाषा में पहुँचे
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-lg">
              Speak yours, they hear theirs. Voice letters for the people you keep
              meaning to call.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href="/app#write" className="btn btn-primary text-lg">
                पहली चिट्ठी लिखें · Write a letter
              </Link>
              <a
                href="#how"
                className="btn border-[#ffd37a] bg-transparent text-[#fff7e6]"
              >
                How it works
              </a>
            </div>
          </div>
        </header>

        <ul
          className="my-8 flex flex-wrap justify-center gap-2"
          aria-label="Supported languages"
        >
          {LANGS.map(l => (
            <li
              key={l.code}
              className="rounded-full border border-line bg-card px-4 py-1.5"
            >
              {l.native}
            </li>
          ))}
        </ul>

        <section id="how" className="scroll-mt-8">
          <h2 className="text-center font-display text-3xl text-sindoor">
            कैसे चलता है · How it works
          </h2>
          <div className="divider" />
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map(step => (
              <li key={step.num} className="card airmail">
                <span className="font-display text-4xl text-genda">{step.num}</span>
                <h3 className="font-display text-2xl">
                  {step.hi} <span className="text-base text-muted">{step.en}</span>
                </h3>
                <p>{step.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-12">
          <h2 className="text-center font-display text-3xl text-sindoor">
            क्या-क्या मिलेगा · Features
          </h2>
          <div className="divider" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(item => (
              <article key={item.title} className="card !my-0 border-t-4 border-t-genda">
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="text-muted">{item.desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-center font-display text-3xl text-sindoor">
            किसके लिए · Who it helps
          </h2>
          <div className="divider" />
          <div className="grid gap-3 md:grid-cols-3">
            {USES.map(item => (
              <article
                key={item.title}
                className="card !my-0 rounded-t-[3rem] text-center"
              >
                <h3 className="font-display text-xl text-neela">{item.title}</h3>
                <p>{item.desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="card mt-12 text-center">
          <h2 className="font-display text-2xl">आज ही किसी को याद कीजिए</h2>
          <p className="text-muted">
            Your family list stays in your browser. Audio and text go to Sarvam AI
            for processing.
          </p>
          <Link href="/app" className="btn btn-primary mt-3">
            शुरू करें · Get started
          </Link>
        </section>
      </main>

      <footer className="mx-auto max-w-5xl px-4 py-8 text-center">
        <div className="warli" aria-hidden="true" />
        <p className="mt-3 font-display text-xl text-sindoor">
          रिश्ते बोलने से बनते हैं
        </p>
        <p className="text-sm text-muted">Built with Sarvam AI · Call Family More</p>
      </footer>
    </>
  );
}