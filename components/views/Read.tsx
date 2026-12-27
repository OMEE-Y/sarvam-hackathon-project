'use client';
import { useEffect, useRef, useState } from 'react';
import { FileText, Lightbulb } from '@phosphor-icons/react';
import { Button, Card, Field, LangSelect, Listen, Title } from '../ui';
import { useDb } from '@/lib/client/store';
import { api, toB64, translate } from '@/lib/client/api';
import type { Lang } from '@/lib/languages';

async function prepare(file: File): Promise<Blob> {
  if (file.type === 'application/pdf') {
    if (file.size > 3_000_000) throw new Error('Keep the PDF under 3 MB.');
    return file;
  }
  const img = await createImageBitmap(file).catch(() => {
    throw new Error('Use a JPG, PNG or PDF.');
  });
  const k = Math.min(1, 2000 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = img.width * k;
  c.height = img.height * k;
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(b => ok(b!), 'image/jpeg', 0.85));
}

export function Read() {
  const db = useDb();
  const [file, setFile] = useState<File | null>(null);
  const [from, setFrom] = useState<Lang>(db.profile.lang);
  const [to, setTo] = useState<Lang>(db.profile.lang);
  const [status, setStatus] = useState('');
  const [raw, setRaw] = useState('');
  const [spoken, setSpoken] = useState('');
  const [meaning, setMeaning] = useState('');
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  async function readIt() {
    if (!file) throw new Error('Choose a photo or PDF first.');
    setRaw('');
    setSpoken('');
    setMeaning('');
    try {
      const blob = await prepare(file);
      setStatus('पढ़ रहे हैं… this can take a minute.');
      const { jobId } = await api<{ jobId: string }>('scan', {
        file: await toB64(blob),
        type: blob.type,
        language: from,
      });
      let text: string | undefined;
      for (let i = 0; i < 40 && text === undefined; i++) {
        await new Promise(r => setTimeout(r, i ? 5000 : 1500));
        if (!alive.current) return;
        const s = await api<{ done: boolean; text?: string }>(
          `scan?jobId=${encodeURIComponent(jobId)}`
        );
        if (s.done) text = s.text ?? '';
      }
      if (text === undefined) {
        throw new Error('Still processing after a long wait. Try a smaller file.');
      }
      if (!text) throw new Error('No text found. Try a sharper, well lit photo.');
      setRaw(text);
      setSpoken(await translate(text.slice(0, 8000), from, to));
    } finally {
      setStatus('');
    }
  }

  return (
    <>
      <Title
        hi="पढ़कर सुनाइए"
        en="An old letter, a bank notice, a school circular or a wedding card."
      />
      <Card>
        <Field label="फ़ोटो या PDF · Photo or PDF">
          <input
            className="input"
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            onChange={e => setFile(e.target.files?.[0] ?? null)}
          />
        </Field>
        <div className="grid gap-x-3 sm:grid-cols-2">
          <Field label="कागज़ की भाषा · On paper">
            <LangSelect value={from} onChange={setFrom} />
          </Field>
          <Field label="मुझे सुनाइए · Read it to me in">
            <LangSelect value={to} onChange={setTo} />
          </Field>
        </div>
        <div className="row">
          <Button variant="primary" onClick={readIt}>
            <FileText className="size-4 shrink-0" weight="bold" aria-hidden="true" />
            पढ़िए · Read it
          </Button>
        </div>
        <p role="status">{status}</p>
      </Card>
      {spoken && (
        <Card>
          <h2 className="font-display text-xl">लिखा है · What it says</h2>
          <p className="hand">{spoken}</p>
          <Listen text={spoken.slice(0, 2500)} lang={to} />
          <div className="row">
            <Button
              variant="mor"
              onClick={async () =>
                setMeaning(
                  (
                    await api<{ text: string }>('ai', {
                      task: 'explain',
                      text: raw.slice(0, 4000),
                      language: to,
                    })
                  ).text
                )
              }
            >
              <Lightbulb className="size-4 shrink-0" weight="bold" aria-hidden="true" />
              आसान भाषा में · Explain simply
            </Button>
          </div>
          <p className="mt-2 text-sm text-muted">
            AI can misread. Check dates, amounts and medicine names on the original.
          </p>
        </Card>
      )}
      {meaning && (
        <Card letter>
          <h2 className="font-display text-xl">मतलब · Meaning</h2>
          <p className="hand">{meaning}</p>
          <Listen text={meaning.slice(0, 2500)} lang={to} />
        </Card>
      )}
    </>
  );
}