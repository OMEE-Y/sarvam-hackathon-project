'use client';

import { useState } from 'react';
import { Button, Card, Field, Listen, Title } from '@/components/ui';
import { NeedFamily } from './Family';
import { useDb } from '@/lib/client/store';
import { api } from '@/lib/client/api';
import { FESTIVALS } from '@/lib/festivals';

type Starter = { q: string; en?: string };

export function Ideas({ to }: { to?: string }) {
  const db = useDb();
  const [who, setWho] = useState(to ?? '');
  const [occasion, setOccasion] = useState('Ordinary day');
  const [qs, setQs] = useState<Starter[]>([]);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');

  const p = db.family.find(x => x.id === who) ?? db.family[0];

  return (
    <>
      <Title
        hi="बात शुरू करें"
        en="Not sure what to say? Get questions that open people up."
      />
      {!p ? (
        <NeedFamily />
      ) : (
        <Card>
          <div className="grid gap-x-3 sm:grid-cols-2">
            <Field label="किससे · With">
              <select
                className="input"
                value={p.id}
                onChange={e => {
                  setWho(e.target.value);
                  setQs([]);
                }}
              >
                {db.family.map(x => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="मौका · Occasion">
              <select
                className="input"
                value={occasion}
                onChange={e => setOccasion(e.target.value)}
              >
                <option>Ordinary day</option>
                {FESTIVALS.slice(1).map(f => (
                  <option key={f.id}>{f.en}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="row">
            <Button
              variant="primary"
              onClick={async () => {
                const r = await api<{ text: string; data: unknown }>('ai', {
                  task: 'starters',
                  name: p.name,
                  relation: p.relation,
                  notes: p.notes,
                  language: p.lang,
                  occasion,
                });
                const parsed: Starter[] = Array.isArray(r.data)
                  ? r.data
                      .filter(
                        (x: unknown): x is { q: unknown; en?: unknown } =>
                          Boolean(x && typeof x === 'object' && 'q' in x && (x as { q?: unknown }).q)
                      )
                      .map(x => ({ q: String(x.q).trim(), en: String(x.en ?? '').trim() }))
                      .filter(x => Boolean(x.q))
                  : [];
                setQs(parsed.length > 0 ? parsed : [{ q: r.text }]);
              }}
            >
              सवाल सुझाइए · Suggest questions
            </Button>
          </div>
        </Card>
      )}

      {p &&
        qs.map((x, idx) => (
          <Card key={`${idx}-${x.q.slice(0, 24)}`}>
            <p className="hand">{x.q}</p>
            {x.en && <p className="text-muted">{x.en}</p>}
            <Listen text={x.q.slice(0, 2500)} lang={p.lang} voice={p.voice} />
          </Card>
        ))}

      <Card>
        <h2 className="font-display text-xl">कुछ भी पूछिए · Ask in any language</h2>
        <Field label="सवाल · Question">
          <input
            className="input"
            value={question}
            maxLength={1000}
            placeholder="नानी को दिवाली पर क्या भेजूँ?"
            onChange={e => setQuestion(e.target.value)}
          />
        </Field>
        <div className="row">
          <Button
            onClick={async () => {
              if (!question.trim()) throw new Error('Type a question first.');
              const r = await api<{ text: string }>('ai', {
                task: 'ask',
                text: question.trim(),
                language: db.profile.lang,
              });
              setAnswer(r.text);
            }}
          >
            पूछें · Ask
          </Button>
        </div>
        {answer && <p className="mt-3 whitespace-pre-wrap">{answer}</p>}
      </Card>
    </>
  );
}