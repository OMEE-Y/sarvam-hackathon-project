'use client';

import { useState } from 'react';
import { Play, Translate, Trash, X } from '@phosphor-icons/react';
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
import { langName, type Lang } from '@/lib/languages';

function Item({ s }: { s: Story }) {
  const db = useDb();
  const [audio, setAudio] = useState<Blob | null>(null);
  const [tr, setTr] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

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

  return (
    <Card>
      <h2 className="font-display text-xl">{s.title}</h2>
      <p className="text-sm text-muted">
        {s.teller} · {new Date(s.at).toLocaleDateString('en-IN')}
        {s.tags.length > 0 ? ` · ${s.tags.join(', ')}` : ''}
      </p>
      {s.summary && <p>{s.summary}</p>}
      <details>
        <summary className="cursor-pointer">पूरी बात · Full words</summary>
        <p className="hand">{s.text}</p>
      </details>
      <div className="row">
        <Button
          onClick={async () => {
            const a = await getAudio(s.id);
            if (!a) throw new Error('Audio is not on this device.');
            setAudio(a);
          }}
        >
          <Play className="size-4 shrink-0" weight="fill" aria-hidden="true" />
          उनकी आवाज़ · Their voice
        </Button>
        <Button
          onClick={async () =>
            setTr(await translate(s.text.slice(0, 8000), s.lang, db.profile.lang))
          }
        >
          <Translate className="size-4 shrink-0" weight="bold" aria-hidden="true" />
          अनुवाद · In {langName(db.profile.lang)}
        </Button>
        <Button onClick={() => setConfirmDelete(true)}>
          <Trash className="size-4 shrink-0" weight="bold" aria-hidden="true" />
          हटाएँ
        </Button>
      </div>

      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`delete-story-${s.id}`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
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
                <p className="mt-1 text-sm text-muted">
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

            <div className="mt-5 flex justify-end gap-2">
              <Button disabled={deleting} onClick={() => setConfirmDelete(false)}>
                रद्द · Cancel
              </Button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="btn btn-primary"
              >
                <Trash size={16} weight="bold" aria-hidden="true" />
                {deleting ? 'हटा रहे हैं…' : 'हटाएँ · Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {audio && <Player blob={audio} />}
      {tr && <p className="hand mt-2">{tr}</p>}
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
    <>
      <Title hi="यादों की पोटली" en="Record Dadi’s stories before they fade." />
      <Card letter>
        <Field label="कहानीकार · Storyteller">
          <input
            className="input"
            list="tellers"
            value={teller}
            maxLength={60}
            onChange={e => setTeller(e.target.value)}
          />
        </Field>
        <datalist id="tellers">
          {db.family.map(f => (
            <option key={f.id} value={f.name} />
          ))}
        </datalist>
        <Field label="भाषा · Language">
          <LangSelect value={lang} onChange={setLang} />
        </Field>
        <p className="mt-2 text-sm text-muted">
          Ask them first if it is okay to record.
        </p>
        <MicButton
          label="कहानी रिकॉर्ड करें · Record story"
          maxSeconds={300}
          onAudio={save}
        />
      </Card>
      <Field label="खोजें · Search">
        <input
          type="search"
          className="input"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      </Field>
      {items.map(s => (
        <Item key={s.id} s={s} />
      ))}
      {!items.length && (
        <p className="mt-4 text-muted">
          {db.stories.length
            ? 'No match.'
            : 'अभी कोई कहानी नहीं · No stories yet.'}
        </p>
      )}
    </>
  );
}