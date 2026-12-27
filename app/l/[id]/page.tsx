'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  ArrowCounterClockwise,
  Microphone,
  PaperPlaneTilt,
  Pause,
  Play,
  Stop,
  Trash,
} from '@phosphor-icons/react';
import { FESTIVALS } from '@/lib/festivals';

type LetterData = {
  _id?: string;
  id?: string;
  from: string;
  to: string;
  text: string;
  festival?: string;
  audio: string;
  mime: string;
  createdAt: number;
};

const fmt = (s: number) => {
  const n = Math.max(0, Math.floor(Number.isFinite(s) ? s : 0));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};

const toB64 = (blob: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onloadend = () => ok(String(r.result || '').split(',')[1] || '');
    r.onerror = () => no(new Error('Could not read audio.'));
    r.readAsDataURL(blob);
  });

export default function SharedLetterPage() {
  const { id } = useParams<{ id: string }>();
  const [letter, setLetter] = useState<LetterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [showText, setShowText] = useState(true);

  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const [replyBlob, setReplyBlob] = useState<Blob | null>(null);
  const [replyUrl, setReplyUrl] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    fetch(`/api/letters/${encodeURIComponent(id)}`)
      .then(async res => {
        if (!res.ok) {
          throw new Error(
            res.status === 404
              ? 'This letter has expired or could not be found.'
              : 'Could not load this letter.'
          );
        }
        return res.json();
      })
      .then(d => alive && setLetter(d.letter ?? d))
      .catch(e =>
        alive && setError(e instanceof Error ? e.message : 'Something went wrong.')
      )
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setSecs(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);

  useEffect(() => {
    return () => {
      if (replyUrl) URL.revokeObjectURL(replyUrl);
      streamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, [replyUrl]);

  const togglePlay = async (replay = false) => {
    const el = audioRef.current;
    if (!el) return;
    if (!replay && playing) {
      el.pause();
      return setPlaying(false);
    }
    if (replay) {
      el.currentTime = 0;
      setTime(0);
    }
    await el
      .play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false));
  };

  const clearReply = () => {
    if (replyUrl) URL.revokeObjectURL(replyUrl);
    setReplyUrl(null);
    setReplyBlob(null);
    setSecs(0);
    setReplyError('');
  };

  const startRec = async () => {
    if (sending) return;
    setReplyError('');
    setSent(false);
    try {
      audioRef.current?.pause();
      setPlaying(false);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = e => e.data.size > 0 && chunksRef.current.push(e.data);
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        if (replyUrl) URL.revokeObjectURL(replyUrl);
        setReplyBlob(blob);
        setReplyUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      };
      recRef.current = rec;
      setSecs(0);
      rec.start();
      setRecording(true);
    } catch {
      setReplyError('Please allow microphone access and try again.');
    }
  };

  const stopRec = () => {
    if (recRef.current?.state !== 'inactive') recRef.current?.stop();
    setRecording(false);
  };

  const sendReply = async () => {
    if (sending || !id || (!replyBlob && !replyText.trim())) return;
    try {
      setSending(true);
      setReplyError('');
      const body: Record<string, string> = {
        from: letter?.to || 'Family',
        text: replyText.trim(),
      };
      if (replyBlob) {
        body.audio = await toB64(replyBlob);
        body.mime = replyBlob.type || 'audio/webm';
      }
      const res = await fetch(`/api/letters/${encodeURIComponent(id)}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error || 'Could not send your reply.');
      }
      setSent(true);
      clearReply();
      setReplyText('');
    } catch (e) {
      setReplyError(e instanceof Error ? e.message : 'Failed to send reply.');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <main className="grid min-h-dvh place-items-center bg-paper p-6 font-sans text-[#2a2118]">
        <p className="font-display text-2xl">चिट्ठी खुल रही है…</p>
      </main>
    );
  }

  if (error || !letter) {
    return (
      <main className="grid min-h-dvh place-items-center bg-paper p-6 font-sans text-[#2a2118]">
        <div className="w-full max-w-sm rounded-2xl border border-[#dfd5c3] bg-[#fbf4e4] p-6 text-center shadow-sm">
          <h1 className="font-display text-2xl text-sindoor">Letter Unavailable</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#665848]">
            {error || 'This letter is no longer available.'}
          </p>
        </div>
      </main>
    );
  }

  const matchedFestival = FESTIVALS.find(f => f.id === letter.festival);
  const [accentA, accentB] = matchedFestival?.colors ?? ['#b83a22', '#0b6b5e'];

  const date = letter.createdAt
    ? new Date(letter.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

  const canSendNoteOnly = !replyUrl && Boolean(replyText.trim());

  return (
    <main className="min-h-dvh bg-paper px-3.5 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))] font-sans text-[#2a2118] sm:px-4 sm:py-8">
      <div className="mx-auto max-w-lg space-y-5">
        {/* Letter Card */}
        <article
          className="overflow-hidden rounded-2xl border border-[#dfd5c3] bg-[#fbf4e4] shadow-md"
          style={{
            boxShadow: `0 10px 28px color-mix(in srgb, ${accentA} 12%, transparent)`,
          }}
        >
          <div
            aria-hidden="true"
            className="h-2 w-full"
            style={{
              background: `linear-gradient(135deg, ${accentA}, ${accentB})`,
            }}
          />

          <div className="space-y-5 p-5 sm:p-7">
            <header className="flex items-start justify-between gap-4 border-b border-[#e4d5b4] pb-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#665848]">
                  {(matchedFestival?.hi || letter.festival) && (
                    <span
                      className="rounded-full bg-[#fffdf6] px-2.5 py-0.5 font-semibold"
                      style={{
                        color: accentA,
                        border: `1px solid ${accentA}33`,
                      }}
                    >
                      {matchedFestival?.hi || letter.festival}
                    </span>
                  )}
                  {date && <span>{date}</span>}
                </div>

                <h1
                  className="font-display text-3xl leading-tight sm:text-4xl"
                  style={{ color: accentA }}
                >
                  प्रिय {letter.to}
                </h1>

                <p className="text-sm text-[#665848]">
                  From <span className="font-semibold text-[#2a2118]">{letter.from}</span>
                </p>
              </div>

              <div
                aria-hidden="true"
                style={{ borderColor: `${accentA}77`, color: accentA }}
                className="grid size-14 shrink-0 rotate-6 place-content-center rounded-full border-2 border-dashed bg-[#fffdf6] font-display text-xs"
              >
                चिट्ठी
              </div>
            </header>

            {letter.audio && (
              <audio
                ref={audioRef}
                src={`data:${letter.mime || 'audio/mpeg'};base64,${letter.audio}`}
                onLoadedMetadata={e => setDur(e.currentTarget.duration || 0)}
                onTimeUpdate={e => setTime(e.currentTarget.currentTime || 0)}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => {
                  setPlaying(false);
                  setTime(dur);
                }}
                preload="auto"
              />
            )}

            {/* Audio Player */}
            <div className="space-y-2.5 rounded-xl border border-[#e4d5b4] bg-[#fffdf6] p-3.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => togglePlay(false)}
                  style={{
                    background: `linear-gradient(135deg, ${accentA}, ${accentB})`,
                  }}
                  className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition hover:opacity-95 sm:text-base"
                >
                  {playing ? (
                    <Pause size={18} weight="fill" />
                  ) : (
                    <Play size={18} weight="fill" />
                  )}
                  {playing ? 'Pause' : 'Play Letter'}
                </button>

                <button
                  type="button"
                  onClick={() => togglePlay(true)}
                  aria-label="Listen again"
                  className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl border border-[#e4d5b4] bg-[#fbf4e4] text-[#2a2118] transition hover:bg-[#f5ebd6]"
                >
                  <ArrowCounterClockwise size={18} weight="bold" />
                </button>
              </div>

              <div className="space-y-1">
                <input
                  type="range"
                  min={0}
                  max={dur || 1}
                  step={0.1}
                  value={Math.min(time, dur || 1)}
                  onChange={e => {
                    const v = Number(e.target.value);
                    if (audioRef.current) audioRef.current.currentTime = v;
                    setTime(v);
                  }}
                  aria-label="Audio progress"
                  style={{ accentColor: accentA }}
                  className="h-5 w-full cursor-pointer"
                />
                <div className="flex justify-between text-xs tabular-nums text-[#665848]">
                  <span>{fmt(time)}</span>
                  <span>{fmt(dur)}</span>
                </div>
              </div>
            </div>

            {/* Written Note */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#665848]">
                  Letter Note
                </span>
                <button
                  type="button"
                  onClick={() => setShowText(v => !v)}
                  style={{ color: accentA }}
                  className="cursor-pointer rounded px-1.5 py-1 text-xs font-semibold hover:bg-black/5"
                >
                  {showText ? 'Hide' : 'Show'}
                </button>
              </div>

              {showText && (
                <div className="rounded-xl bg-[#fffdf6]/70 p-4">
                  <p className="hand whitespace-pre-wrap text-xl leading-relaxed text-[#2a2118] sm:text-2xl">
                    {letter.text}
                  </p>
                  <p className="mt-4 text-right font-display text-lg text-[#665848]">
                    — {letter.from}
                  </p>
                </div>
              )}
            </div>
          </div>
        </article>

        {/* Reply Section */}
        <section className="space-y-4 rounded-2xl border border-[#dfd5c3] bg-[#fbf4e4] p-5 shadow-sm sm:p-6">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl" style={{ color: accentB }}>
              आवाज़ में जवाब · Reply
            </h2>
            <span className="text-xs text-[#665848]">To {letter.from}</span>
          </div>

          {sent && (
            <p className="rounded-xl border border-mor/30 bg-[#fffdf6] px-3.5 py-2.5 text-sm font-semibold text-[#2a2118]">
              Reply sent to {letter.from}.
            </p>
          )}

          {replyError && (
            <p className="rounded-xl border border-sindoor/30 bg-[#fffdf6] px-3.5 py-2.5 text-sm text-sindoor">
              {replyError}
            </p>
          )}

          {!replyUrl ? (
            <button
              type="button"
              disabled={sending}
              onClick={recording ? stopRec : startRec}
              style={
                recording
                  ? undefined
                  : {
                      background: `linear-gradient(135deg, ${accentB}, ${accentA})`,
                    }
              }
              className={`flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white transition disabled:opacity-60 sm:text-base ${
                recording ? 'animate-pulse bg-sindoor' : 'hover:opacity-95'
              }`}
            >
              {recording ? (
                <Stop size={18} weight="fill" />
              ) : (
                <Microphone size={18} weight="fill" />
              )}
              {recording ? `Stop recording (${fmt(secs)})` : 'Tap to Speak Reply'}
            </button>
          ) : (
            <div className="space-y-3 rounded-xl border border-[#e4d5b4] bg-[#fffdf6] p-3.5">
              <audio controls src={replyUrl} className="w-full" />
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={sending}
                  onClick={clearReply}
                  className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#e4d5b4] bg-[#fbf4e4] px-3 py-2 text-sm font-semibold text-[#2a2118] transition hover:bg-[#f5ebd6]"
                >
                  <Trash size={16} weight="bold" />
                  Discard
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={sendReply}
                  style={{ backgroundColor: accentA }}
                  className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-white transition hover:opacity-95 disabled:opacity-60"
                >
                  <PaperPlaneTilt size={16} weight="fill" />
                  {sending ? 'Sending…' : 'Send'}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2.5 border-t border-[#e4d5b4] pt-3.5">
            <textarea
              rows={2}
              value={replyText}
              disabled={sending}
              onChange={e => setReplyText(e.target.value)}
              placeholder="Or write a short note…"
              className="hand w-full rounded-xl border border-[#e4d5b4] bg-[#fffdf6] px-3.5 py-2.5 text-base text-[#2a2118] focus:outline-none focus:ring-2 focus:ring-black/15"
            />

            {canSendNoteOnly && (
              <button
                type="button"
                disabled={sending}
                onClick={sendReply}
                style={{ backgroundColor: accentA }}
                className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition hover:opacity-95 disabled:opacity-60"
              >
                <PaperPlaneTilt size={16} weight="fill" />
                {sending ? 'Sending…' : 'Send Note'}
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}