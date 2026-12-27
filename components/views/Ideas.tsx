'use client';

import { useState } from 'react';
import {
  Sparkle,
  ChatCircleDots,
  PaperPlaneTilt,
} from '@phosphor-icons/react';

import { Button, Card, Field, Listen, Title } from '@/components/ui';
import { NeedFamily } from './Family';
import { useDb } from '@/lib/client/store';
import { api } from '@/lib/client/api';
import { FESTIVALS } from '@/lib/festivals';

type Starter = {
  q: string;
  en?: string;
};

export function Ideas({ to }: { to?: string }) {
  const db = useDb();

  const [who, setWho] = useState(to ?? '');
  const [occasion, setOccasion] = useState('Ordinary day');
  const [qs, setQs] = useState<Starter[]>([]);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loadingStarters, setLoadingStarters] = useState(false);
  const [loadingAnswer, setLoadingAnswer] = useState(false);

  const p = db.family.find(x => x.id === who) ?? db.family[0];

  const suggestQuestions = async () => {
    if (!p) return;

    setLoadingStarters(true);

    try {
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
                Boolean(
                  x &&
                    typeof x === 'object' &&
                    'q' in x &&
                    (x as { q?: unknown }).q
                )
            )
            .map(x => ({
              q: String(x.q).trim(),
              en: String(x.en ?? '').trim(),
            }))
            .filter(x => Boolean(x.q))
        : [];

      setQs(parsed.length > 0 ? parsed : [{ q: r.text }]);
    } finally {
      setLoadingStarters(false);
    }
  };

  const askQuestion = async () => {
    if (!question.trim()) {
      throw new Error('Type a question first.');
    }

    setLoadingAnswer(true);

    try {
      const r = await api<{ text: string }>('ai', {
        task: 'ask',
        text: question.trim(),
        language: db.profile.lang,
      });

      setAnswer(r.text);
    } finally {
      setLoadingAnswer(false);
    }
  };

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
          <div className="flex items-center gap-2 mb-4">
            <Sparkle size={21} weight="duotone" className="text-primary" />
            <h2 className="font-display text-lg font-semibold">
              Conversation starters
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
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

          <div className="mt-4">
            <Button
              variant="primary"
              onClick={suggestQuestions}
              disabled={loadingStarters}
            >
              <span className="inline-flex items-center gap-2">
                <Sparkle size={18} weight="bold" />
                {loadingStarters
                  ? 'Generating questions...'
                  : 'सवाल सुझाइए · Suggest questions'}
              </span>
            </Button>
          </div>
        </Card>
      )}

      {p && qs.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">
              Suggested questions
            </h2>
            <span className="text-sm text-muted">
              {qs.length} questions
            </span>
          </div>

          {qs.map((x, idx) => (
            <Card key={`${idx}-${x.q.slice(0, 24)}`}>
              <div className="space-y-3">
                <p className="hand text-lg leading-relaxed">{x.q}</p>

                {x.en && (
                  <p className="text-sm text-muted leading-relaxed">
                    {x.en}
                  </p>
                )}

                <div className="pt-2 border-t border-border">
                  <Listen
                    text={x.q.slice(0, 2500)}
                    lang={p.lang}
                    voice={p.voice}
                  />
                </div>
              </div>
            </Card>
          ))}
        </section>
      )}

      <Card>
        <div className="flex items-center gap-2 mb-2">
          <ChatCircleDots
            size={22}
            weight="duotone"
            className="text-primary"
          />
          <h2 className="font-display text-xl font-semibold">
            कुछ भी पूछिए
          </h2>
        </div>

        <p className="text-sm text-muted mb-4">
          Ask anything in your preferred language.
        </p>

        <Field label="सवाल · Question">
          <input
            className="input"
            value={question}
            maxLength={1000}
            placeholder="नानी को दिवाली पर क्या भेजूँ?"
            onChange={e => setQuestion(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !loadingAnswer) {
                askQuestion();
              }
            }}
          />
        </Field>

        <div className="mt-3">
          <Button
            onClick={askQuestion}
            disabled={loadingAnswer || !question.trim()}
          >
            <span className="inline-flex items-center gap-2">
              <PaperPlaneTilt size={18} weight="bold" />
              {loadingAnswer ? 'Thinking...' : 'पूछें · Ask'}
            </span>
          </Button>
        </div>

        {answer && (
          <div className="mt-5 rounded-xl border border-border p-4">
            <p className="text-sm font-medium mb-2">Answer</p>
            <p className="whitespace-pre-wrap leading-relaxed text-sm">
              {answer}
            </p>
          </div>
        )}
      </Card>
    </>
  );
}