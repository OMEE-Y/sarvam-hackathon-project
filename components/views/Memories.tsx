'use client';

import { useState } from 'react';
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
          ▶ उनकी आवाज़ · Their voice
        </Button>
        <Button
          onClick={async () =>
            setTr(await translate(s.text.slice(0, 8000), s.lang, db.profile.lang))
          }
        >
          अनुवाद · In {langName(db.profile.lang)}
        </Button>
        <Button
          onClick={async () => {
            if (!confirm('Delete this story for good?')) return;
            await delAudio(s.id);
            update(d => ({
              ...d,
              stories: d.stories.filter(x => x.id !== s.id),
            }));
          }}
        >
          हटाएँ
        </Button>
      </div>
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