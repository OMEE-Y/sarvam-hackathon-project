'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';

type LetterData = {
  _id?: string;
  id?: string;
  from: string;
  to: string;
  text: string;
  language: string;
  senderLanguage?: string;
  festival?: string;
  audio: string; // base64 audio string
  mime: string;  // e.g. audio/mpeg or audio/wav
  createdAt: number;
  expiresAt?: string;
};

export default function SharedLetterPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [letter, setLetter] = useState<LetterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Audio playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showText, setShowText] = useState(true);

  // Voice reply recording + preview state
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [replyBlob, setReplyBlob] = useState<Blob | null>(null);
  const [replyUrl, setReplyUrl] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  // Fetch the shared letter
  useEffect(() => {
    if (!id) return;
    let active = true;

    async function load() {
      try {
        setLoading(true);
        setError('');
        const res = await fetch(`/api/letters/${encodeURIComponent(id)}`);
        if (!res.ok) {
          throw new Error(
            res.status === 404
              ? 'This letter has expired or could not be found.'
              : 'Could not load this letter. Please try again.'
          );
        }
        const data = await res.json();
        if (active) setLetter(data.letter ?? data);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Something went wrong.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [id]);

  // Recording timer
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setRecordSeconds(s => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  // Clean up object URL for reply preview
  useEffect(() => {
    return () => {
      if (replyUrl) URL.revokeObjectURL(replyUrl);
    };
  }, [replyUrl]);

  const audioSrc = letter
    ? `data:${letter.mime || 'audio/mpeg'};base64,${letter.audio}`
    : '';

  async function handlePlayPause() {
    const el = audioRef.current;
    if (!el) return;

    try {
      if (isPlaying) {
        el.pause();
        setIsPlaying(false);
        return;
      }
      el.playbackRate = 1;
      setAudioLoading(true);
      await el.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    } finally {
      setAudioLoading(false);
    }
  }

  async function handleReplay() {
    const el = audioRef.current;
    if (!el) return;
    try {
      el.currentTime = 0;
      setCurrentTime(0);
      el.playbackRate = 1;
      setAudioLoading(true);
      await el.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    } finally {
      setAudioLoading(false);
    }
  }

  function handleSeek(nextTime: number) {
    const el = audioRef.current;
    if (!el || !Number.isFinite(nextTime)) return;
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  }

  async function startRecording() {
    if (sending) return;
    setReplyError('');
    setSent(false);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
      setReplyError('Microphone is not supported in this browser.');
      return;
    }

    try {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsPlaying(false);
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        if (replyUrl) URL.revokeObjectURL(replyUrl);
        setReplyBlob(blob);
        setReplyUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach(t => t.stop());
      };

      mediaRecorderRef.current = recorder;
      setRecordSeconds(0);
      recorder.start();
      setRecording(true);
    } catch {
      setReplyError(
        'Microphone permission denied. Please allow mic access and try again.'
      );
    }
  }

  function stopRecording() {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  }

  function discardReply() {
    if (replyUrl) URL.revokeObjectURL(replyUrl);
    setReplyUrl(null);
    setReplyBlob(null);
    setRecordSeconds(0);
    setReplyError('');
  }

  function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || '');
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        resolve(base64);
      };
      reader.onerror = () => reject(new Error('Failed to read audio file.'));
      reader.readAsDataURL(blob);
    });
  }

  async function handleSendReply() {
    if (sending || !id || (!replyBlob && !replyText.trim())) return;

    try {
      setSending(true);
      setReplyError('');

      const payload: {
        audio?: string;
        mime?: string;
        text?: string;
        from?: string;
      } = {
        from: letter?.to || 'Family',
        text: replyText.trim(),
      };

      if (replyBlob) {
        payload.audio = await blobToBase64(replyBlob);
        payload.mime = replyBlob.type || 'audio/webm';
      }

      const res = await fetch(`/api/letters/${encodeURIComponent(id)}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(
          errData?.error || errData?.message || 'Could not send your reply. Please try again.'
        );
      }

      setSent(true);
      discardReply();
      setReplyText('');
    } catch (err) {
      setReplyError(
        err instanceof Error ? err.message : 'Failed to send reply.'
      );
    } finally {
      setSending(false);
    }
  }

  function formatTime(secs: number) {
    const safe = Math.max(0, Math.floor(Number.isFinite(secs) ? secs : 0));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-paper text-ink">
        <div className="rounded-2xl border-2 border-genda/70 bg-card px-8 py-6 text-center shadow-sm">
          <p className="font-display text-xl">चिट्ठी खुल रही है · Opening your letter…</p>
        </div>
      </main>
    );
  }

  if (error || !letter) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-paper text-ink">
        <div className="max-w-md w-full rounded-2xl border-2 border-genda/70 border-l-[6px] border-l-sindoor bg-card p-8 text-center space-y-4 shadow-sm">
          <h1 className="font-display text-2xl font-bold text-sindoor">Letter Unavailable</h1>
          <p className="text-base sm:text-lg text-muted">
            {error || 'This letter is no longer available.'}
          </p>
        </div>
      </main>
    );
  }

  const sentDate = letter.createdAt
    ? new Date(letter.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

  return (
    <main className="min-h-screen bg-paper text-ink px-4 py-6 sm:py-10">
      <div className="max-w-xl mx-auto space-y-5">
        {/* Single Traditional Letter Card */}
        <article className="relative overflow-hidden rounded-2xl border-2 border-genda/75 border-l-[6px] border-l-sindoor bg-card p-6 sm:p-8 space-y-6 shadow-sm">
          <span
            aria-hidden="true"
            className="float-right ml-3 grid size-16 sm:size-20 shrink-0 rotate-6 place-content-center rounded-full border-2 border-dashed border-mor bg-paper text-center text-xs sm:text-sm font-semibold text-mor"
          >
            चिट्ठी
            <br />
            डाक
          </span>

          <header className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {letter.festival && (
                <span className="inline-block rounded-full border border-genda bg-paper px-3.5 py-1 text-xs sm:text-sm font-semibold text-sindoor">
                  {letter.festival}
                </span>
              )}
              {sentDate && (
                <span className="text-xs sm:text-sm text-muted">{sentDate}</span>
              )}
              <span className="text-xs sm:text-sm text-muted">
                · Kept for 14 days
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-snug">
              {letter.from} sent you a letter
            </h1>
            <p className="text-base sm:text-lg text-muted">
              प्रिय · For <span className="font-semibold text-ink">{letter.to}</span>
            </p>
          </header>

          {audioSrc && (
            <audio
              ref={audioRef}
              src={audioSrc}
              onLoadedMetadata={e => setDuration(e.currentTarget.duration || 0)}
              onTimeUpdate={e => setCurrentTime(e.currentTarget.currentTime || 0)}
              onWaiting={() => setAudioLoading(true)}
              onCanPlay={() => setAudioLoading(false)}
              onPlay={() => {
                setIsPlaying(true);
                setAudioLoading(false);
              }}
              onPause={() => setIsPlaying(false)}
              onEnded={() => {
                setIsPlaying(false);
                setCurrentTime(duration);
              }}
              preload="auto"
            />
          )}

          {/* Simple Big Listen Controls for Parents & Elders */}
          <div className="rounded-xl border border-genda/50 bg-paper/70 p-4 space-y-3">
            <button
              type="button"
              onClick={handlePlayPause}
              disabled={audioLoading}
              className={`w-full rounded-xl py-4 px-6 text-xl sm:text-2xl font-bold transition cursor-pointer shadow-sm disabled:opacity-70 ${
                isPlaying
                  ? 'bg-ink text-paper'
                  : 'bg-sindoor hover:opacity-95 text-white'
              }`}
            >
              {audioLoading
                ? 'Loading voice…'
                : isPlaying
                  ? '⏸ Pause Letter'
                  : '▶ Play Letter'}
            </button>

            <div className="space-y-1">
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 1}
                step={0.1}
                value={Math.min(currentTime, duration > 0 ? duration : 1)}
                onChange={e => handleSeek(Number(e.target.value))}
                disabled={duration <= 0}
                aria-label="Audio progress"
                className="w-full accent-sindoor cursor-pointer disabled:cursor-default"
              />
              <div className="flex justify-between text-xs sm:text-sm text-muted">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleReplay}
              disabled={audioLoading}
              className="w-full rounded-xl py-3.5 px-4 text-lg font-semibold border-2 border-genda/70 bg-card hover:bg-paper transition cursor-pointer disabled:opacity-70"
            >
              ↺ Listen Again
            </button>
          </div>

          {/* Written Letter Body */}
          <section className="border-t border-genda/50 pt-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg sm:text-xl font-semibold text-sindoor">
                लिखित चिट्ठी · Written Letter
              </h2>
              <button
                type="button"
                onClick={() => setShowText(v => !v)}
                className="rounded-lg border border-genda/60 bg-paper px-3 py-1.5 text-sm font-medium text-ink hover:bg-card transition cursor-pointer"
              >
                {showText ? 'Hide text' : 'Show text'}
              </button>
            </div>

            {showText && (
              <div className="rounded-xl border border-genda/40 bg-paper/70 p-4 sm:p-5">
                <p className="hand text-xl sm:text-2xl leading-loose whitespace-pre-wrap">
                  {letter.text}
                </p>
                <p className="mt-4 text-right font-display text-base text-muted">
                  — {letter.from}
                </p>
              </div>
            )}
          </section>
        </article>

        {/* Simple Voice Reply Card */}
        <section className="rounded-2xl border-2 border-mor/50 bg-card p-6 sm:p-7 space-y-4 shadow-sm">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-mor">
              आवाज़ में जवाब · Reply by Voice
            </h2>
            <p className="mt-1 text-sm sm:text-base text-muted">
              Tap below and speak naturally—{letter.from} will hear your voice.
            </p>
          </div>

          {sent && (
            <div className="rounded-xl bg-mor/10 border border-mor/40 p-4 text-ink text-base sm:text-lg font-medium">
              Your reply has been sent to {letter.from}.
            </div>
          )}

          {replyError && (
            <p className="rounded-xl bg-sindoor/10 border border-sindoor/40 p-3.5 text-sindoor text-base font-medium">
              {replyError}
            </p>
          )}

          {!replyUrl && (
            <div>
              {!recording ? (
                <button
                  type="button"
                  disabled={sending}
                  onClick={startRecording}
                  className="w-full rounded-xl py-4 px-6 text-xl sm:text-2xl font-bold bg-mor hover:opacity-95 disabled:opacity-60 text-white transition cursor-pointer shadow-sm"
                >
                  🎙 Tap to Speak Reply
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="w-full rounded-xl py-4 px-6 text-xl sm:text-2xl font-bold bg-sindoor hover:opacity-95 text-white transition cursor-pointer animate-pulse"
                >
                  ⏹ Done Speaking ({formatTime(recordSeconds)})
                </button>
              )}
            </div>
          )}

          {replyUrl && (
            <div className="rounded-xl border border-genda/50 bg-paper/70 p-4 space-y-4">
              <p className="text-base sm:text-lg font-semibold">
                Listen to your reply before sending:
              </p>
              <audio controls src={replyUrl} className="w-full" />

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={sending}
                  onClick={discardReply}
                  className="rounded-xl py-3.5 px-4 text-base sm:text-lg font-semibold border-2 border-genda/70 bg-card hover:bg-paper disabled:opacity-60 transition cursor-pointer"
                >
                  Record Again
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={handleSendReply}
                  className="rounded-xl py-3.5 px-4 text-base sm:text-lg font-bold bg-sindoor hover:opacity-95 disabled:opacity-60 text-white transition cursor-pointer"
                >
                  {sending ? 'Sending…' : 'Send Reply'}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-genda/40">
            <label className="block text-sm font-medium text-muted">
              Or type a short message (optional)
            </label>
            <textarea
              rows={2}
              value={replyText}
              disabled={sending}
              onChange={e => setReplyText(e.target.value)}
              placeholder="Write a short note…"
              className="w-full rounded-xl border border-genda/60 bg-paper/60 px-4 py-3 text-base sm:text-lg text-ink disabled:opacity-60"
            />
            {!replyUrl && replyText.trim() && (
              <button
                type="button"
                disabled={sending}
                onClick={handleSendReply}
                className="w-full rounded-xl py-3.5 px-4 text-base sm:text-lg font-bold bg-sindoor hover:opacity-95 disabled:opacity-60 text-white transition cursor-pointer"
              >
                {sending ? 'Sending…' : 'Send Note'}
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}