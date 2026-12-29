'use client';

import { useEffect, useState } from 'react';
import {
  BookOpenText,
  MagnifyingGlass,
  Play,
  Tag,
  Translate,
  Trash,
  X,
} from '@phosphor-icons/react';
import {
  Button,
  Card,
  Field,
  LangSelect,
  MicButton,
  Player,
  Title,
  toast,
  errorText,
} from '@/components/ui';
import {
  update,
  useDb,
  uid,
  putAudio,
  getAudio,
  delAudio,
  type Story,
} from '@/lib/client/store';
import { api, transcribe, translate } from '@/lib/client/api';
import { langName, langNative, type Lang } from '@/lib/languages';

function Item({ s }: { s: Story }) {
  const db = useDb();
  const [audio, setAudio] = useState<Blob | null>(null);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [tr, setTr] = useState('');
  const [translating, setTranslating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!confirmDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) {
        setConfirmDelete(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmDelete, deleting]);

  async function handleDelete() {
    if (deleting) return;
    try {
      setDeleting(true);
      await delAudio(s.id);
      update(d => ({
        ...d,
        stories: d.stories.filter(x => x.id !== s.id),
      }));
      setConfirmDelete(false);
      toast('कहानी हटा दी गई · Story deleted');
    } finally {
      setDeleting(false);
    }
  }

  async function handlePlay() {
    if (loadingAudio) return;
    try {
      setLoadingAudio(true);
      const a = await getAudio(s.id);
      if (!a) throw new Error('Audio is not on this device.');
      setAudio(a);
    } finally {
      setLoadingAudio(false);
    }
  }

  async function handleTranslate() {
    if (translating) return;
    try {
      setTranslating(true);
      const next = await translate(s.text.slice(0, 8000), s.lang, db.profile.lang);
      setTr(next);
    } finally {
      setTranslating(false);
    }
  }

  return (
    <Card className="space-y-3 border-l-[6px] border-l-genda">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-black/10 pb-2.5">
        <div className="min-w-0 space-y-1">
          <h2 className="font-display text-xl leading-snug text-ink sm:text-2xl">
            {s.title}
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted sm:text-sm">
            <span className="font-semibold text-ink">{s.teller}</span>
            <span>·</span>
            <time>
              {new Date(s.at).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </time>
            <span className="rounded-full bg-mor/10 px-2.5 py-0.5 text-xs font-medium text-mor">
              {langNative(s.lang)}
            </span>
          </div>
        </div>
      </div>

      {s.summary && (
        <p className="rounded-xl bg-paper/80 px-3.5 py-2.5 text-sm leading-relaxed text-ink sm:text-base">
          {s.summary}
        </p>
      )}

      {s.tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Story tags">
          <Tag size={14} weight="bold" className="text-muted" aria-hidden="true" />
          {s.tags.map(tag => (
            <span
              key={tag}
              className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-medium text-muted"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      <details className="rounded-xl border border-line/80 bg-paper/50 px-3.5 py-2">
        <summary className="flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-ink">
          <BookOpenText size={16} weight="bold" className="text-neela" aria-hidden="true" />
          <span>पूरी बात · Full words</span>
        </summary>
        <p className="hand mt-2.5 border-t border-black/10 pt-2.5 text-base leading-relaxed text-ink sm:text-lg">
          {s.text}
        </p>
      </details>

      <div className="row pt-1">
        <Button
          className="w-full justify-center sm:w-auto"
          disabled={loadingAudio}
          onClick={handlePlay}
        >
          <Play className="size-4 shrink-0" weight="fill" aria-hidden="true" />
          <span>{loadingAudio ? 'खुल रहा है…' : 'उनकी आवाज़ · Their voice'}</span>
        </Button>

        <Button
          variant="mor"
          className="w-full justify-center sm:w-auto"
          disabled={translating}
          onClick={handleTranslate}
        >
          <Translate className="size-4 shrink-0" weight="bold" aria-hidden="true" />
          <span>
            {translating ? 'अनुवाद हो रहा है…' : `अनुवाद · In ${langName(db.profile.lang)}`}
          </span>
        </Button>

        <Button
          className="w-full justify-center text-sindoor sm:ml-auto sm:w-auto"
          onClick={() => setConfirmDelete(true)}
        >
          <Trash className="size-4 shrink-0" weight="bold" aria-hidden="true" />
          <span>हटाएँ · Delete</span>
        </Button>
      </div>

      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`delete-story-${s.id}`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-[1px] sm:items-center"
          onClick={() => !deleting && setConfirmDelete(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border-2 border-line bg-card p-5 text-ink shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id={`delete-story-${s.id}`}
                  className="font-display text-xl text-sindoor"
                >
                  कहानी हटाएँ · Delete story
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Delete <b className="text-ink">{s.title}</b> for good? Its saved audio
                  on this device will also be removed.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="btn btn-icon shrink-0"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                className="w-full justify-center sm:w-auto"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
              >
                रद्द · Cancel
              </Button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="btn btn-primary w-full justify-center sm:w-auto"
              >
                <Trash size={16} weight="bold" aria-hidden="true" />
                {deleting ? 'हटा रहे हैं…' : 'हटाएँ · Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {audio && (
        <div className="pt-1">
          <Player blob={audio} />
        </div>
      )}

      {tr && (
        <div className="rounded-xl border border-mor/25 bg-mor/5 p-3.5">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-mor">
            {langName(db.profile.lang)}
          </p>
          <p className="hand text-base leading-relaxed text-ink sm:text-lg">{tr}</p>
        </div>
      )}
    </Card>
  );
}

export function Memories() {
  const db = useDb();
  const [teller, setTeller] = useState('');
  const [lang, setLang] = useState<Lang>(db.family[0]?.lang ?? db.profile.lang);
  const [q, setQ] = useState('');

  const query = q.trim().toLowerCase();
  const items = db.stories.filter(s =>
    [s.title, s.summary, s.text, s.teller, ...s.tags]
      .join(' ')
      .toLowerCase()
      .includes(query)
  );

  async function save(blob: Blob) {
    const { text } = await transcribe(blob, lang);
    const id = uid();
    await putAudio(id, blob);
    const story: Story = {
      id,
      teller: teller.trim() || 'परिवार',
      lang,
      text,
      title: text.slice(0, 40),
      summary: '',
      tags: [],
      at: Date.now(),
    };
    update(d => ({ ...d, stories: [story, ...d.stories] }));

    try {
      const r = await api<{ data: unknown }>('ai', {
        task: 'story',
        text: text.slice(0, 4000),
        language: db.profile.lang,
      });
      const data = r.data as
        | { title?: unknown; summary?: unknown; tags?: unknown }
        | null
        | undefined;
      if (data?.title) {
        const cleanTags = Array.isArray(data.tags)
          ? data.tags.map(t => String(t).trim()).filter(Boolean)
          : [];
        update(d => ({
          ...d,
          stories: d.stories.map(s =>
            s.id === id
              ? {
                  ...s,
                  title: String(data.title).trim() || s.title,
                  summary: String(data.summary ?? '').trim(),
                  tags: cleanTags,
                }
              : s
          ),
        }));
      }
    } catch (e) {
      toast('Story saved. Title could not be generated: ' + errorText(e));
    }
  }

  return (
    <div className="space-y-4">
      <Title hi="यादों की पोटली" en="Record Dadi’s stories before they fade." />

      <Card letter className="space-y-2">
        <div className="grid gap-x-3 sm:grid-cols-2">
          <Field label="कहानीकार · Storyteller">
            <input
              className="input"
              list="tellers"
              value={teller}
              maxLength={60}
              placeholder="नानी, दादा, माँ…"
              onChange={e => setTeller(e.target.value)}
            />
          </Field>

          <Field label="भाषा · Language">
            <LangSelect value={lang} onChange={setLang} />
          </Field>
        </div>

        <datalist id="tellers">
          {db.family.map(f => (
            <option key={f.id} value={f.name} />
          ))}
        </datalist>

        <p className="pt-2 text-xs text-muted sm:text-sm">
          Ask them first if it is okay to record · Up to 5 minutes per story.
        </p>

        <MicButton
          label="कहानी रिकॉर्ड करें · Record story"
          maxSeconds={300}
          onAudio={save}
        />
      </Card>

      <Card className="!my-2 py-3.5">
        <div className="flex items-center justify-between gap-2 pb-1">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <MagnifyingGlass size={16} weight="bold" className="text-mor" aria-hidden="true" />
            <span>खोजें · Search memories</span>
          </span>
          <span className="text-xs text-muted">
            {items.length} / {db.stories.length}
          </span>
        </div>

        <div className="relative mt-1.5">
          <input
            type="search"
            className="input !mt-0 pr-10"
            value={q}
            placeholder="Search by name, festival, village, or words…"
            onChange={e => setQ(e.target.value)}
          />
          {q && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQ('')}
              className="btn btn-icon absolute right-1 top-1/2 size-9 -translate-y-1/2"
            >
              <X size={16} weight="bold" />
            </button>
          )}
        </div>
      </Card>

      {items.length > 0 ? (
        <div className="space-y-3">
          {items.map(s => (
            <Item key={s.id} s={s} />
          ))}
        </div>
      ) : (
        <Card className="py-8 text-center">
          <p className="text-base font-medium text-ink">
            {db.stories.length
              ? 'कोई मेल नहीं · No matching stories.'
              : 'अभी कोई कहानी नहीं · No stories yet.'}
          </p>
          <p className="mt-1 text-sm text-muted">
            {db.stories.length
              ? 'Try a different word or clear the search filter.'
              : 'Record a story above to save their voice and transcript.'}
          </p>
          {db.stories.length > 0 && q && (
            <div className="mt-4 flex justify-center">
              <Button onClick={() => setQ('')}>Clear search</Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}