'use client';

import { useState } from 'react';
import { Button, Card, Listen, Player, Title, toast } from '@/components/ui';
import {
  update,
  useDb,
  getAudio,
  delAudio,
  type SentLetter,
} from '@/lib/client/store';
import { api, fromB64 } from '@/lib/client/api';
import { langNative } from '@/lib/languages';
import type { Reply } from '@/lib/server/letters';

function Letter({ l }: { l: SentLetter }) {
  const db = useDb();
  const [replies, setReplies] = useState<Reply[] | null>(null);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [ideasByReply, setIdeasByReply] = useState<Record<string, string[]>>({});

  return (
    <Card>
      <p className="text-sm text-muted">
        {l.to} · {langNative(l.lang)} ·{' '}
        {new Date(l.at).toLocaleDateString('en-IN')}
      </p>
      <p className="hand">{l.text}</p>
      <div className="row">
        <Button
          onClick={async () => {
            const a = await getAudio(l.id);
            if (!a) throw new Error('Audio is not on this device.');
            setAudio(a);
          }}
        >
          ▶ सुनें
        </Button>
        {l.shareId && l.token && (
          <Button
            variant="mor"
            onClick={async () => {
              const r = await api<{ replies?: Reply[] }>(
                `letters/${l.shareId}`,
                undefined,
                { headers: { 'x-owner-token': l.token! } }
              );
              setReplies(Array.isArray(r.replies) ? r.replies : []);
            }}
          >
            📬 जवाब देखें · Check replies
          </Button>
        )}
        {l.shareId && (
          <Button
            onClick={async () => {
              await navigator.clipboard.writeText(`${location.origin}/l/${l.shareId}`);
              toast('Link copied');
            }}
          >
            🔗 Copy link
          </Button>
        )}
        <Button
          onClick={async () => {
            if (!confirm('Delete this letter? Its link will stop working.')) return;
            if (l.shareId && l.token) {
              await api(`letters/${l.shareId}`, undefined, {
                method: 'DELETE',
                headers: { 'x-owner-token': l.token },
              }).catch(e => {
                if (!/expired|removed|not found/i.test(String(e?.message ?? ''))) {
                  throw e;
                }
              });
            }
            await delAudio(l.id);
            update(d => ({
              ...d,
              letters: d.letters.filter(x => x.id !== l.id),
            }));
          }}
        >
          हटाएँ
        </Button>
      </div>
      {audio && <Player blob={audio} />}
      {replies && replies.length === 0 && (
        <p className="mt-2 text-muted">अभी कोई जवाब नहीं · No replies yet.</p>
      )}
      {replies?.map(r => {
        const replyIdeas = ideasByReply[r.id] ?? [];
        const replyMime = (r as Reply & { mime?: string }).mime || 'audio/webm';
        return (
          <div
            key={r.id}
            className="mt-3 rounded-xl border-l-4 border-l-mor bg-paper p-3"
          >
            <p className="hand">{r.translated}</p>
            {r.transcript && r.transcript !== r.translated && (
              <p className="text-sm text-muted">{r.transcript}</p>
            )}
            {r.audio && <Player blob={fromB64(r.audio, replyMime)} autoPlay={false} />}
            <div className="row">
              <Listen text={r.translated} lang={db.profile.lang} />
              <Button
                onClick={async () => {
                  const res = await api<{ data?: unknown; ideas?: unknown; replies?: unknown }>('ai', {
                    task: 'replies',
                    text: r.translated || r.transcript,
                    language: db.profile.lang,
                  });
                  const rawList = Array.isArray(res.data)
                    ? res.data
                    : Array.isArray(res.ideas)
                      ? res.ideas
                      : Array.isArray(res.replies)
                        ? res.replies
                        : [];
                  const nextIdeas = Array.from(
                    new Set(rawList.map(item => String(item).trim()).filter(Boolean))
                  );
                  setIdeasByReply(prev => ({ ...prev, [r.id]: nextIdeas }));
                }}
              >
                💡 क्या कहूँ? · Suggest a reply
              </Button>
            </div>
            {replyIdeas.length > 0 && (
              <ul className="mt-2 list-disc pl-5">
                {replyIdeas.map((idea, i) => (
                  <li key={`${r.id}-${i}`}>{idea}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </Card>
  );
}

export function Inbox() {
  const db = useDb();
  return (
    <>
      <Title hi="डाकघर" en="Your letters and the replies that came back." />
      {db.letters.length === 0 && (
        <Card>
          <p>अभी कोई चिट्ठी नहीं। No letters yet.</p>
          <div className="row">
            <a className="btn btn-primary" href="#write">
              लिखिए · Write one
            </a>
          </div>
        </Card>
      )}
      {db.letters.map(l => (
        <Letter key={l.id} l={l} />
      ))}
    </>
  );
}