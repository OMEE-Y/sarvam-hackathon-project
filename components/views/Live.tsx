'use client';

import { useState } from 'react';
import { Microphone, User, UsersThree } from '@phosphor-icons/react';
import { Card, Field, LangSelect, MicButton, Player, Title } from '@/components/ui';
import { useDb, uid } from '@/lib/client/store';
import { speak, transcribe, translate } from '@/lib/client/api';
import { safeVoice, type Lang } from '@/lib/languages';

type Turn = { id: string; said: string; heard: string; audio?: Blob };

export function Live() {
  const db = useDb();
  const [a, setA] = useState<Lang>(db.profile.lang);
  const [b, setB] = useState<Lang>(
    db.family.find(f => f.lang !== db.profile.lang)?.lang ??
      (db.profile.lang === 'ta-IN' ? 'hi-IN' : 'ta-IN')
  );
  const [turns, setTurns] = useState<Turn[]>([]);

  const turn = (from: Lang, to: Lang, preferredVoice: string) => async (blob: Blob) => {
    const said = (await transcribe(blob, from)).text;
    const heard = await translate(said, from, to);
    const id = uid();
    setTurns(t => [{ id, said, heard }, ...t]);
    const voice = safeVoice(preferredVoice, to);
    const audio = await speak(heard, to, voice);
    setTurns(t => t.map(x => (x.id === id ? { ...x, audio } : x)));
  };

  return (
    <>
      <Title
        hi="आमने-सामने"
        en="Sit together. Tap your button, talk, and they hear it in their language."
      />
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Card>
          <Field label="मैं · Me">
            <LangSelect value={a} onChange={setA} />
          </Field>
          <div className="mt-2 flex items-center gap-1.5 text-sm text-muted">
            <User className="size-4 shrink-0" weight="bold" aria-hidden="true" />
            <Microphone className="size-4 shrink-0" weight="bold" aria-hidden="true" />
            <span>बोलिए · Speak</span>
          </div>
          <MicButton
            label="बोलिए · Speak"
            maxSeconds={28}
            onAudio={turn(a, b, 'priya')}
          />
        </Card>
        <Card>
          <Field label="वो · Them">
            <LangSelect value={b} onChange={setB} />
          </Field>
          <div className="mt-2 flex items-center gap-1.5 text-sm text-muted">
            <UsersThree className="size-4 shrink-0" weight="bold" aria-hidden="true" />
            <Microphone className="size-4 shrink-0" weight="bold" aria-hidden="true" />
            <span>बोलिए · Speak</span>
          </div>
          <MicButton
            label="बोलिए · Speak"
            maxSeconds={28}
            onAudio={turn(b, a, 'shubh')}
          />
        </Card>
      </div>
      <div aria-live="polite">
        {turns.map(t => (
          <Card key={t.id} className="border-l-[6px] border-l-mor">
            <p className="text-muted">{t.said}</p>
            <p className="hand">{t.heard}</p>
            {t.audio && <Player blob={t.audio} />}
          </Card>
        ))}
      </div>
    </>
  );
}