import Link from 'next/link';
import { Toggles } from '@/components/Toggles';
import { LANGS } from '@/lib/languages';

const STEPS = [
  ['१', 'बोलिए · Speak', 'Talk in your language. Saaras transcribes it.'],
  ['२', 'बदलिए · Translate', 'Mayura adapts it into everyday Indian languages.'],
  ['३', 'भेजिए · Send', 'Bulbul speaks it. Share a link; they reply by voice.'],
] as const;

const FEATURES = [
  ['Voice letter links', 'One tap to listen—no app or sign-up needed.'],
  ['Two-way replies', 'They speak back; you read and hear it in yours.'],
  ['Live talk', 'Two languages, one shared phone conversation.'],
  ['Read it to me', 'Snap a letter or notice and hear it explained.'],
  ['AI letter writer', 'Rough notes turned into a warm spoken letter.'],
  ['Festival letters', 'Diwali, Eid, Onam, Pongal, birthdays, and more.'],
  ['Memory book', 'Preserve elders’ stories in their own voice.'],
  ['Call reminders', 'Streaks, birthdays, and gentle family reminders.'],
] as const;

const USES = [
  ['Grandchildren', 'Speak with Nani in her language, even if you never learned it.'],
  ['Away from home', 'Send a voice letter between shifts and stay close.'],
  ['Two mother tongues', 'Bridge language gaps across relatives and in-laws.'],
  ['Elders & notices', 'Hear bank letters or invitations in plain words.'],
  ['Family history', 'Capture Dada’s stories before they fade.'],
  ['Friends & teachers', 'Say thanks in the language they feel most at home in.'],
] as const;

export default function Landing() {
  return (
    <>
      <div className="toran" aria-hidden="true" />

      <nav
        aria-label="Primary"
        className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3"
      >
        <span className="font-display text-2xl text-sindoor transition-transform duration-200 hover:scale-[1.02]">
          चिट्ठी
        </span>
        <div className="flex items-center gap-2">
          <Toggles />
          <Link
            href="/app"
            className="btn btn-primary transition duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]"
          >
            खोलिए · Open
          </Link>
        </div>
      </nav>

      <main id="main" className="mx-auto max-w-5xl space-y-14 px-4 pb-6">
        <header className="jharokha px-5 pb-12 pt-14 text-center shadow-sm">
          <div className="mandala" aria-hidden="true" />
          <div className="relative space-y-4">
            <p className="text-sm tracking-widest text-[#ffe8b8]">॥ नमस्ते ॥</p>
            <h1 className="font-display text-4xl leading-tight text-[#ffd37a] sm:text-6xl">
              अपनी भाषा में बोलिए,
              <br />
              उनकी भाषा में पहुँचे
            </h1>
            <p className="mx-auto max-w-xl text-base text-[#fff7e6]/90 sm:text-lg">
              Speak yours, they hear theirs. Voice letters for the family you keep
              meaning to call.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href="/app#write"
                className="btn btn-primary text-base transition duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] sm:text-lg"
              >
                पहली चिट्ठी लिखें · Write a letter
              </Link>
              <a
                href="#film"
                className="btn border-[#ffd37a]/80 bg-black/20 text-[#fff7e6] transition duration-200 hover:-translate-y-0.5 hover:bg-black/35 active:translate-y-0 active:scale-[0.98]"
              >
                Watch film
              </a>
            </div>
          </div>
        </header>

        <ul
          className="flex flex-wrap justify-center gap-2"
          aria-label="Supported languages"
        >
          {LANGS.map(l => (
            <li
              key={l.code}
              className="rounded-full border border-line bg-card px-3.5 py-1 text-sm shadow-2xs transition duration-150 hover:-translate-y-0.5 hover:border-genda"
            >
              {l.native}
            </li>
          ))}
        </ul>

        <section id="film" className="scroll-mt-8 space-y-4">
          <div className="text-center">
            <h2 className="font-display text-3xl text-sindoor">
              फ़िल्म · Chitthi in action
            </h2>
            <p className="mt-1 text-sm text-muted">
              Voice letters, cross-language replies, live talk, and family memories.
            </p>
          </div>
          <div className="card !my-0 overflow-hidden p-2.5 transition duration-200 hover:border-genda/70 sm:p-4">
            <video
              src="/chitthi-film-720p.mp4"
              controls
              playsInline
              preload="metadata"
              className="aspect-video w-full rounded-xl bg-black"
            />
          </div>
        </section>

        <section id="how" className="scroll-mt-8 space-y-4">
          <h2 className="text-center font-display text-3xl text-sindoor">
            कैसे चलता है · How it works
          </h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map(([num, title, desc]) => (
              <li
                key={num}
                className="card airmail !my-0 flex flex-col gap-1.5 transition duration-200 hover:-translate-y-1"
              >
                <span className="font-display text-3xl text-genda">{num}</span>
                <h3 className="font-display text-xl">{title}</h3>
                <p className="text-sm text-muted sm:text-base">{desc}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-4">
          <h2 className="text-center font-display text-3xl text-sindoor">
            क्या-क्या मिलेगा · Features
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(([title, desc]) => (
              <article
                key={title}
                className="card !my-0 border-t-4 border-t-genda transition duration-200 hover:-translate-y-1 hover:border-t-sindoor"
              >
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-muted">{desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-center font-display text-3xl text-sindoor">
            किसके लिए · Who it helps
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {USES.map(([title, desc]) => (
              <article
                key={title}
                className="card !my-0 rounded-t-[2.5rem] text-center transition duration-200 hover:-translate-y-1 hover:border-neela"
              >
                <h3 className="font-display text-xl text-neela">{title}</h3>
                <p className="mt-1 text-sm text-muted">{desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="card !my-0 border-l-[6px] border-l-sindoor text-center transition duration-200 hover:border-l-genda">
          <h2 className="font-display text-2xl">आज ही किसी को याद कीजिए</h2>
          <p className="mx-auto mt-1 max-w-lg text-sm text-muted sm:text-base">
            Your family list stays in your browser; voice and text are processed with Sarvam AI.
          </p>
          <Link
            href="/app"
            className="btn btn-primary mt-4 transition duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]"
          >
            शुरू करें · Get started
          </Link>
        </section>
      </main>

      <footer className="mx-auto max-w-5xl px-4 py-8 text-center">
        <div className="warli" aria-hidden="true" />
        <p className="mt-3 font-display text-xl text-sindoor">रिश्ते बोलने से बनते हैं</p>
        <p className="text-xs text-muted sm:text-sm">
          Built with Sarvam AI · Call Family More
        </p>
      </footer>
    </>
  );
}