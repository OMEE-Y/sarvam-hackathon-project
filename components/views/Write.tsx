'use client';

import { useState } from 'react';
import {
  Image as ImageIcon,
  LinkSimple,
  PaperPlaneTilt,
  PencilSimple,
  ShareNetwork,
  Sparkle,
  SpeakerHigh,
} from '@phosphor-icons/react';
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
import { api, speak, transcribe, translate } from '@/lib/client/api';
import { FESTIVALS, festival } from '@/lib/festivals';
import { langNative, safeVoice, type Lang } from '@/lib/languages';
import { postcard } from '@/lib/client/postcard';

function saveBlobFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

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
  const waNumber = phone.length === 10 ? `91${phone}` : phone;

  const wa = (text: string) => {
    const base = waNumber ? `https://wa.me/${waNumber}` : 'https://wa.me/';
    window.open(`${base}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  function formatForRecipient(raw: string) {
    return raw
      .replace(/आपला\/आपली/g, signOff)
      .replace(/(?:\[तुमचे नाव\]|चिठी|चिट्ठी)\s*$/g, senderName);
  }

  function currentPostcardText() {
    return (theirs || mine).trim();
  }

  async function buildPostcardBlob() {
    const text = currentPostcardText();
    if (!text) {
      throw new Error('Write or translate a letter first to make a postcard.');
    }
    return postcard(text, addressAs, festival(theme).colors);
  }

  async function downloadPostcard() {
    const blob = await buildPostcardBlob();
    saveBlobFile(blob, 'chitthi-postcard.png');
    toast('पोस्टकार्ड डाउनलोड हो गया · Postcard downloaded');
  }

  async function sharePostcardToWhatsApp() {
    const blob = await buildPostcardBlob();
    const caption = link
      ? `${addressAs}, आपके लिए एक चिट्ठी · ${link}`
      : `${addressAs}, आपके लिए चिट्ठी पोस्टकार्ड`;
    const file = new File([blob], 'chitthi-postcard.png', { type: 'image/png' });

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      try {
        await navigator.share({
          files: [file],
          text: caption,
        });
        toast('पोस्टकार्ड साझा किया गया · Postcard shared');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    saveBlobFile(blob, 'chitthi-postcard.png');
    wa(caption);
    toast('PNG saved — attach chitthi-postcard.png in WhatsApp');
  }

  async function voiceIt(text: string) {
    if (!text.trim()) throw new Error('Nothing to read out yet.');
    setReady({ audio: await speak(text, person.lang, speaker, pace), text });
  }

  async function publishLetter(rawText: string, audioBlob?: Blob) {
    if (!db.profile.name) {
      throw new Error('Add your name under “About me” on the Family tab first.');
    }
    const text = rawText.trim();
    if (!text) {
      throw new Error('Write or speak a message first.');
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
    if (audioBlob) await putAudio(id, audioBlob);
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
    toast('चिट्ठी भेज दी गई · Letter sent');
  }

  async function sendManual() {
    const raw = mine.trim();
    if (!raw) {
      throw new Error('Write or speak your letter first.');
    }
    setLink('');
    const translated = await translate(raw, source, person.lang, {
      tone,
      gender: db.profile.gender,
    });
    const finalText = formatForRecipient(translated || raw);
    setTheirs(finalText);
    const audioBlob = ready?.text === finalText ? ready.audio : undefined;
    await publishLetter(finalText, audioBlob);
  }

  async function share() {
    const text = theirs.trim();
    if (!text) {
      throw new Error('Translate or write the letter in their language first.');
    }
    await publishLetter(text, ready?.text === text ? ready.audio : undefined);
  }

  const hasLetterText = Boolean(theirs.trim() || mine.trim());

  return (
    <div className="space-y-4">
      <Title
        hi="चिट्ठी लिखिए"
        en="Speak or type in any language. They hear it in theirs."
      />

      {/* Upgraded Festival / Occasion Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-0.5 text-xs text-muted">
          <span>अवसर · Occasion &amp; theme</span>
          <span className="hidden sm:inline">Tap to apply starter draft</span>
        </div>
        <div
          className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
          role="tablist"
          aria-label="Festival templates"
        >
          {FESTIVALS.map(f => {
            const active = theme === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-pressed={active}
                className={`group flex shrink-0 items-center gap-2.5 rounded-2xl border px-3.5 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-genda ${
                  active
                    ? 'border-genda bg-card shadow-sm ring-2 ring-genda/70'
                    : 'border-black/10 bg-card/80 hover:border-black/25 hover:bg-card'
                }`}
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
                <span
                  className="size-4 shrink-0 rounded-full shadow-inner ring-1 ring-black/15"
                  style={{
                    background: `linear-gradient(135deg,${f.colors[0]},${f.colors[1]})`,
                  }}
                  aria-hidden="true"
                />
                <span className="flex flex-col leading-tight">
                  <span className="text-sm font-semibold">{f.hi}</span>
                  <span className="text-[11px] text-muted">{f.en}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Composer Card */}
      <Card letter>
        <div className="mb-2 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <Field label="किसको · To">
              <select
                className="input w-full"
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
          </div>

          <span
            className="mt-5 grid size-16 shrink-0 rotate-6 place-content-center rounded-full border-2 border-mor bg-card px-1 text-center text-xs font-medium leading-tight text-mor sm:size-20 sm:text-sm"
            title={`Recipient language: ${langNative(person.lang)}`}
          >
            {langNative(person.lang)}
          </span>
        </div>

        <Field label="आपकी बात · Your words or rough points">
          <textarea
            className="input hand min-h-28 w-full resize-y text-base sm:min-h-32"
            value={mine}
            maxLength={2000}
            placeholder="माइक दबाकर बोलिए, या यहाँ लिखिए…"
            onChange={e => {
              setMine(e.target.value);
              setSource(null);
            }}
          />
        </Field>

        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="w-full sm:w-auto">
            <MicButton
              label="बोलिए · Tap and speak"
              onAudio={async b => {
                const r = await transcribe(b);
                setMine(m => [m.trim(), r.text].filter(Boolean).join(' '));
                setSource(r.language);
              }}
            />
          </div>

          <Button variant="mor" className="w-full justify-center sm:w-auto" onClick={sendManual}>
            <PaperPlaneTilt className="size-4 shrink-0" weight="bold" aria-hidden="true" />
            सीधा भेजें · Send directly
          </Button>

          <Button
            className="w-full justify-center sm:w-auto"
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
            <PencilSimple className="size-4 shrink-0" weight="bold" aria-hidden="true" />
            AI से लिखवाइए · Write it for me
          </Button>

          <Button
            className="w-full justify-center sm:w-auto"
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
            <Sparkle className="size-4 shrink-0" weight="bold" aria-hidden="true" />
            सुंदर बनाइए · Polish
          </Button>
        </div>
      </Card>

      {/* Translation, Voice & Sharing Card */}
      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="अंदाज़ · Tone">
            <select
              className="input w-full"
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
              className="input w-full"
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

        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button
            variant="primary"
            className="w-full justify-center sm:w-auto"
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
              const signedText = formatForRecipient(text);
              setTheirs(signedText);
              await voiceIt(signedText);
            }}
          >
            अनुवाद और आवाज़ · Translate and voice it
          </Button>
        </div>

        <div className="mt-3">
          <Field label="उनकी भाषा में · In their language (you can edit)">
            <textarea
              className="input hand min-h-28 w-full resize-y text-base sm:min-h-32"
              value={theirs}
              maxLength={2500}
              onChange={e => {
                setTheirs(e.target.value);
                reset();
              }}
            />
          </Field>
        </div>

        {theirs && (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button className="w-full justify-center sm:w-auto" onClick={() => voiceIt(theirs)}>
              <SpeakerHigh className="size-4 shrink-0" weight="bold" aria-hidden="true" />
              सुनें · Listen
            </Button>
            {person.lang !== 'en-IN' && (
              <Button
                className="w-full justify-center sm:w-auto"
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

        {roman && (
          <p className="hand mt-2.5 rounded-xl bg-black/5 px-3 py-2 text-sm text-muted">
            {roman}
          </p>
        )}

        {ready && (
          <div className="mt-3">
            <Player blob={ready.audio} />
          </div>
        )}

        {(ready || hasLetterText) && (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {ready && (
              <Button
                variant="primary"
                className="w-full justify-center sm:w-auto"
                onClick={share}
              >
                <LinkSimple className="size-4 shrink-0" weight="bold" aria-hidden="true" />
                लिंक बनाएँ · Create share link
              </Button>
            )}
            {ready && (
              <Button
                className="w-full justify-center sm:w-auto"
                onClick={() =>
                  saveBlobFile(
                    ready.audio,
                    `chitthi.${ready.audio.type.includes('wav') ? 'wav' : 'mp3'}`
                  )
                }
              >
                ऑडियो · Audio
              </Button>
            )}
            {hasLetterText && (
              <>
                <Button className="w-full justify-center sm:w-auto" onClick={downloadPostcard}>
                  <ImageIcon className="size-4 shrink-0" weight="bold" aria-hidden="true" />
                  पोस्टकार्ड · Postcard
                </Button>
                <Button
                  variant="mor"
                  className="w-full justify-center sm:w-auto"
                  onClick={sharePostcardToWhatsApp}
                >
                  <ShareNetwork className="size-4 shrink-0" weight="bold" aria-hidden="true" />
                  WhatsApp पोस्टकार्ड
                </Button>
              </>
            )}
          </div>
        )}

        {link && (
          <div className="mt-4 space-y-2.5 rounded-xl border-2 border-dashed border-mor bg-mor/5 p-3.5">
            <p className="text-sm font-semibold">
              लिंक तैयार है · Anyone with this link can hear it for 14 days.
            </p>
            <p className="break-all rounded-lg bg-card px-2.5 py-1.5 font-mono text-xs sm:text-sm">
              {link}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button
                variant="mor"
                className="w-full justify-center sm:w-auto"
                onClick={() =>
                  wa(`${addressAs}, आपके लिए एक चिट्ठी · ${link}`)
                }
              >
                WhatsApp
              </Button>
              <Button
                className="w-full justify-center sm:w-auto"
                onClick={async () => {
                  await navigator.clipboard.writeText(link);
                  toast('कॉपी हो गया · Copied');
                }}
              >
                Copy
              </Button>
              <a className="btn w-full justify-center text-center sm:w-auto" href="#inbox">
                जवाब देखें · See replies
              </a>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}