'use client';

import { useState } from 'react';
import {
  Button,
  Card,
  Field,
  MicButton,
  Player,
  Title,
  VoiceSelect,
  toast,
} from '@/components/ui';
import { NeedFamily } from './Family';
import { update, useDb, uid, putAudio } from '@/lib/client/store';
import { api, download, speak, transcribe, translate } from '@/lib/client/api';
import { FESTIVALS, festival } from '@/lib/festivals';
import { langNative, safeVoice, type Lang } from '@/lib/languages';
import { postcard } from '@/lib/client/postcard';

export function Write({ to }: { to?: string }) {
  const db = useDb();
  const [who, setWho] = useState(to ?? '');
  const [theme, setTheme] = useState('yaad');
  const [mine, setMine] = useState('');
  const [source, setSource] = useState<Lang | null>(null);
  const [theirs, setTheirs] = useState('');
  const [roman, setRoman] = useState('');
  const [tone, setTone] = useState('modern-colloquial');
  const [voice, setVoice] = useState('');
  const [pace, setPace] = useState(0.9);
  const [ready, setReady] = useState<{ audio: Blob; text: string } | null>(null);
  const [link, setLink] = useState('');

  const person = db.family.find(p => p.id === who) ?? db.family[0];
  if (!person) {
    return (
      <>
        <Title hi="चिट्ठी लिखिए" en="Speak or type. They hear it in their language." />
        <NeedFamily />
      </>
    );
  }

  const addressAs = person.relation?.trim() || person.name;
  const senderName = db.profile.name?.trim() || 'Om';
  const signOff = db.profile.gender === 'Female' ? 'आपली' : 'आपला';
  const speaker = safeVoice(voice || person.voice, person.lang);
  const reset = () => {
    setReady(null);
    setLink('');
    setRoman('');
  };
  const phone = person.phone.replace(/\D/g, '');
  const wa = (text: string) =>
    window.open(
      `https://wa.me/${phone.length === 10 ? '91' + phone : phone}?text=${encodeURIComponent(
        text
      )}`,
      '_blank',
      'noopener'
    );

  async function voiceIt(text: string) {
    if (!text.trim()) throw new Error('Nothing to read out yet.');
    setReady({ audio: await speak(text, person.lang, speaker, pace), text });
  }

  async function share() {
    if (!db.profile.name) {
      throw new Error('Add your name under “About me” on the Family tab first.');
    }
    const text = theirs.trim();
    if (!text) {
      throw new Error('Translate or write the letter in their language first.');
    }
    const r = await api<{ id: string; token: string }>('letters', {
      text,
      language: person.lang,
      speaker,
      pace,
      from: db.profile.name,
      to: addressAs,
      senderLanguage: db.profile.lang,
      festival: theme,
    });
    const id = uid();
    if (ready?.text === text) await putAudio(id, ready.audio);
    update(d => ({
      ...d,
      letters: [
        {
          id,
          to: addressAs,
          lang: person.lang,
          text,
          at: Date.now(),
          shareId: r.id,
          token: r.token,
        },
        ...d.letters,
      ],
    }));
    setLink(`${location.origin}/l/${r.id}`);
  }

  return (
    <>
      <Title
        hi="चिट्ठी लिखिए"
        en="Speak or type in any language. They hear it in theirs."
      />
      <div
        className="flex gap-2 overflow-x-auto pb-2"
        role="group"
        aria-label="Festival templates"
      >
        {FESTIVALS.map(f => (
          <button
            key={f.id}
            type="button"
            aria-pressed={theme === f.id}
            className="btn shrink-0 text-white aria-pressed:ring-4 aria-pressed:ring-genda"
            style={{ background: `linear-gradient(135deg,${f.colors[0]},${f.colors[1]})` }}
            onClick={() => {
              setTheme(f.id);
              if (!mine.trim() || FESTIVALS.some(x => x.draft === mine)) {
                setMine(f.draft);
                setSource('en-IN');
                reset();
                setTheirs('');
              }
            }}
          >
            {f.hi}
          </button>
        ))}
      </div>

      <Card letter>
        <span className="float-right ml-2 grid size-20 rotate-6 place-content-center rounded-full border-2 border-mor bg-card text-center text-sm text-mor">
          {langNative(person.lang)}
        </span>
        <Field label="किसको · To">
          <select
            className="input"
            value={person.id}
            onChange={e => {
              setWho(e.target.value);
              setVoice('');
              setTheirs('');
              reset();
            }}
          >
            {db.family.map(p => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.relation || 'family'}) · {langNative(p.lang)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="आपकी बात · Your words or rough points">
          <textarea
            className="input hand"
            value={mine}
            maxLength={2000}
            placeholder="माइक दबाकर बोलिए, या यहाँ लिखिए…"
            onChange={e => {
              setMine(e.target.value);
              setSource(null);
            }}
          />
        </Field>
        <MicButton
          label="बोलिए · Tap and speak"
          onAudio={async b => {
            const r = await transcribe(b);
            setMine(m => [m.trim(), r.text].filter(Boolean).join(' '));
            setSource(r.language);
          }}
        />
        <div className="row">
          <Button
            onClick={async () => {
              if (!mine.trim()) throw new Error('Write a few rough points first.');
              const r = await api<{ text: string }>('ai', {
                task: 'compose',
                text: mine,
                language: person.lang,
                name: person.name,
                relation: person.relation,
                occasion: festival(theme).en,
              });
              setMine(r.text);
              setSource(person.lang);
              setTheirs('');
              reset();
            }}
          >
            ✍ AI से लिखवाइए · Write it for me
          </Button>
          <Button
            onClick={async () => {
              if (!mine.trim()) throw new Error('Write something first.');
              const r = await api<{ text: string }>('ai', {
                task: 'polish',
                text: mine,
                language: source ?? db.profile.lang,
              });
              setMine(r.text);
              reset();
            }}
          >
            ✨ सुंदर बनाइए · Polish
          </Button>
        </div>
      </Card>

      <Card>
        <div className="grid gap-x-3 sm:grid-cols-3">
          <Field label="अंदाज़ · Tone">
            <select
              className="input"
              value={tone}
              onChange={e => setTone(e.target.value)}
            >
              <option value="modern-colloquial">घरेलू · Everyday</option>
              <option value="formal">आदर से · Respectful</option>
              <option value="code-mixed">मिली-जुली · Mixed with English</option>
            </select>
          </Field>
          <Field label="आवाज़ · Voice">
            <VoiceSelect
              lang={person.lang}
              value={speaker}
              onChange={v => {
                setVoice(v);
                reset();
              }}
            />
          </Field>
          <Field label="रफ़्तार · Speed">
            <select
              className="input"
              value={pace}
              onChange={e => {
                setPace(Number(e.target.value));
                reset();
              }}
            >
              <option value={0.8}>धीरे · Slow</option>
              <option value={0.9}>आराम से · Gentle</option>
              <option value={1}>सामान्य · Normal</option>
              <option value={1.15}>तेज़ · Fast</option>
            </select>
          </Field>
        </div>
        <div className="row">
          <Button
            variant="primary"
            onClick={async () => {
              if (!mine.trim()) {
                throw new Error(
                  'पहले कुछ बोलिए या लिखिए। Say or type something first.'
                );
              }
              reset();
              const text = await translate(mine.trim(), source, person.lang, {
                tone,
                gender: db.profile.gender,
              });
              const signedText = text
                .replace(/आपला\/आपली/g, signOff)
                .replace(/(?:\[तुमचे नाव\]|चिठी|चिट्ठी)\s*$/g, senderName);
              setTheirs(signedText);
              await voiceIt(signedText);
            }}
          >
            अनुवाद और आवाज़ · Translate and voice it
          </Button>
        </div>
        <Field label="उनकी भाषा में · In their language (you can edit)">
          <textarea
            className="input hand"
            value={theirs}
            maxLength={2500}
            onChange={e => {
              setTheirs(e.target.value);
              reset();
            }}
          />
        </Field>
        {theirs && (
          <div className="row">
            <Button onClick={() => voiceIt(theirs)}>🔊 सुनें · Listen</Button>
            {person.lang !== 'en-IN' && (
              <Button
                onClick={async () =>
                  setRoman(
                    (
                      await api<{ text: string }>('transliterate', {
                        text: theirs,
                        source: person.lang,
                      })
                    ).text
                  )
                }
              >
                Aa अंग्रेज़ी अक्षर · Romanise
              </Button>
            )}
          </div>
        )}
        {roman && <p className="hand mt-2 text-muted">{roman}</p>}
        {ready && (
          <>
            <Player blob={ready.audio} />
            <div className="row">
              <Button variant="primary" onClick={share}>
                🔗 लिंक बनाएँ · Create share link
              </Button>
              <Button
                onClick={() =>
                  download(
                    ready.audio,
                    `chitthi.${ready.audio.type.includes('wav') ? 'wav' : 'mp3'}`
                  )
                }
              >
                ऑडियो · Audio
              </Button>
              <Button
                onClick={async () =>
                  download(
                    await postcard(ready.text, addressAs, festival(theme).colors),
                    'chitthi-postcard.png'
                  )
                }
              >
                पोस्टकार्ड · Postcard
              </Button>
            </div>
          </>
        )}
        {link && (
          <div className="mt-3 rounded-xl border-2 border-dashed border-mor p-3">
            <p className="font-semibold">
              लिंक तैयार है · Anyone with this link can hear it for 14 days.
            </p>
            <p className="break-all">{link}</p>
            <div className="row">
              <Button
                variant="mor"
                onClick={() =>
                  wa(`${addressAs}, आपके लिए एक चिट्ठी 💌 ${link}`)
                }
              >
                WhatsApp
              </Button>
              <Button
                onClick={async () => {
                  await navigator.clipboard.writeText(link);
                  toast('कॉपी हो गया · Copied');
                }}
              >
                Copy
              </Button>
              <a className="btn" href="#inbox">
                जवाब देखें · See replies
              </a>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}