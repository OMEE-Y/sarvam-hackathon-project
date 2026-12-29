'use client';

import { useEffect, useState } from 'react';
import {
  EnvelopeOpen,
  Lightbulb,
  LinkSimple,
  Play,
  Trash,
  X,
} from '@phosphor-icons/react';
import { Button, Card, Listen, Player, Title, toast } from '@/components/ui';
import {
  update,
  useDb,
  getAudio,
  delAudio,
  type SentLetter,
} from '@/lib/client/store';
import { api, fromB64, speak } from '@/lib/client/api';
import { langNative } from '@/lib/languages';
import type { Reply } from '@/lib/server/letters';

function Letter({ l }: { l: SentLetter }) {
  const db = useDb();
  const [replies, setReplies] = useState<Reply[] | null>(null);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [loadingIdeasId, setLoadingIdeasId] = useState<string | null>(null);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [ideasByReply, setIdeasByReply] = useState<Record<string, string[]>>({});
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
      setConfirmDelete(false);
      toast('चिट्ठी हटा दी गई · Letter deleted');
    } finally {
      setDeleting(false);
    }
  }

  async function handlePlayAudio() {
    if (loadingAudio) return;
    try {
      setLoadingAudio(true);
      const localAudio = await getAudio(l.id);
      if (localAudio) {
        setAudio(localAudio);
        return;
      }
      if (!l.text.trim()) {
        throw new Error('Audio is not on this device.');
      }
      const synthesized = await speak(l.text, l.lang);
      setAudio(synthesized);
    } finally {
      setLoadingAudio(false);
    }
  }

  async function handleFetchReplies() {
    if (!l.shareId || !l.token || loadingReplies) return;
    try {
      setLoadingReplies(true);
      const r = await api<{ replies?: Reply[] }>(
        `letters/${l.shareId}`,
        undefined,
        { headers: { 'x-owner-token': l.token } }
      );
      setReplies(Array.isArray(r.replies) ? r.replies : []);
    } finally {
      setLoadingReplies(false);
    }
  }

  async function handleSuggestReply(r: Reply) {
    if (loadingIdeasId === r.id) return;
    try {
      setLoadingIdeasId(r.id);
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
    } finally {
      setLoadingIdeasId(null);
    }
  }

  return (
    <Card className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-ink">{l.to}</span>
          <span className="rounded-full bg-mor/10 px-2.5 py-0.5 text-xs font-medium text-mor">
            {langNative(l.lang)}
          </span>
        </div>
        <time className="text-xs text-muted">
          {new Date(l.at).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </time>
      </div>

      <p className="hand whitespace-pre-line text-base leading-relaxed sm:text-lg">
        {l.text}
      </p>

      <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap">
        <Button
          className="w-full justify-center sm:w-auto"
          disabled={loadingAudio}
          onClick={handlePlayAudio}
        >
          <Play className="size-4 shrink-0" weight="fill" aria-hidden="true" />
          {loadingAudio ? 'सुन रहे हैं… Loading audio' : 'सुनें · Listen'}
        </Button>

        {l.shareId && l.token && (
          <Button
            variant="mor"
            className="w-full justify-center sm:w-auto"
            disabled={loadingReplies}
            onClick={handleFetchReplies}
          >
            <EnvelopeOpen className="size-4 shrink-0" weight="bold" aria-hidden="true" />
            {loadingReplies ? 'देख रहे हैं… Checking' : 'जवाब देखें · Check replies'}
          </Button>
        )}

        {l.shareId && (
          <Button
            className="w-full justify-center sm:w-auto"
            onClick={async () => {
              await navigator.clipboard.writeText(`${location.origin}/l/${l.shareId}`);
              toast('लिंक कॉपी हो गया · Link copied');
            }}
          >
            <LinkSimple className="size-4 shrink-0" weight="bold" aria-hidden="true" />
            लिंक कॉपी करें · Copy link
          </Button>
        )}

        <Button
          className="w-full justify-center text-sindoor sm:ml-auto sm:w-auto"
          onClick={() => setConfirmDelete(true)}
        >
          <Trash className="size-4 shrink-0" weight="bold" aria-hidden="true" />
          हटाएँ · Delete
        </Button>
      </div>

      {audio && (
        <div className="pt-1">
          <Player blob={audio} />
        </div>
      )}

      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`delete-letter-${l.id}`}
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
                  id={`delete-letter-${l.id}`}
                  className="font-display text-xl text-sindoor"
                >
                  चिट्ठी हटाएँ · Delete letter
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Delete this letter to <b className="text-ink">{l.to}</b>? Its share link
                  will stop working.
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

      {replies && replies.length === 0 && (
        <div className="rounded-xl border border-dashed border-black/15 bg-paper/60 p-3.5 text-center text-sm text-muted">
          अभी कोई जवाब नहीं · No replies yet.
        </div>
      )}

      {replies && replies.length > 0 && (
        <div className="space-y-3 border-t border-black/10 pt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            जवाब · Replies ({replies.length})
          </p>
          {replies.map(r => {
            const replyIdeas = ideasByReply[r.id] ?? [];
            const replyMime = (r as Reply & { mime?: string }).mime || 'audio/webm';
            const isLoadingIdeas = loadingIdeasId === r.id;

            return (
              <div
                key={r.id}
                className="space-y-2.5 rounded-xl border-l-4 border-l-mor bg-paper p-3.5 shadow-2xs"
              >
                <p className="hand text-base leading-relaxed text-ink">
                  {r.translated}
                </p>

                {r.transcript && r.transcript !== r.translated && (
                  <p className="rounded-lg bg-black/5 px-2.5 py-1.5 text-xs text-muted sm:text-sm">
                    {r.transcript}
                  </p>
                )}

                {r.audio && <Player blob={fromB64(r.audio, replyMime)} autoPlay={false} />}

                <div className="flex flex-col gap-2 pt-0.5 sm:flex-row sm:flex-wrap sm:items-center">
                  <Listen text={r.translated} lang={db.profile.lang} label="सुनें · Listen" />
                  <Button
                    className="w-full justify-center sm:w-auto"
                    disabled={isLoadingIdeas}
                    onClick={() => handleSuggestReply(r)}
                  >
                    <Lightbulb
                      className="size-4 shrink-0"
                      weight="bold"
                      aria-hidden="true"
                    />
                    {isLoadingIdeas ? 'सोच रहे हैं… Thinking' : 'जवाब सुझाइए · Suggest a reply'}
                  </Button>
                </div>

                {replyIdeas.length > 0 && (
                  <div className="space-y-1.5 border-t border-black/10 pt-2.5">
                    <p className="text-xs font-medium text-muted">
                      सुझाए गए जवाब · Suggested replies (tap to copy)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {replyIdeas.map((idea, i) => (
                        <button
                          key={`${r.id}-${i}`}
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(idea);
                            toast('जवाब कॉपी हो गया · Reply copied');
                          }}
                          className="rounded-full border border-mor/25 bg-card px-3 py-1.5 text-left text-xs font-medium text-ink transition hover:border-mor hover:bg-mor/5 active:scale-[0.99] sm:text-sm"
                        >
                          {idea}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function Inbox() {
  const db = useDb();

  return (
    <div className="space-y-4">
      <Title hi="मेरी डाक" en="Your letters and the replies that came back." />

      {db.letters.length === 0 ? (
        <Card className="py-8 text-center">
          <p className="text-base font-medium text-ink">अभी कोई चिट्ठी नहीं · No letters yet.</p>
          <p className="mt-1 text-sm text-muted">
            Start a letter in any language and check back here for replies.
          </p>
          <div className="mt-4 flex justify-center">
            <a className="btn btn-primary w-full justify-center sm:w-auto" href="#write">
              चिट्ठी लिखें · Write one
            </a>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {db.letters.map(l => (
            <Letter key={l.id} l={l} />
          ))}
        </div>
      )}
    </div>
  );
}