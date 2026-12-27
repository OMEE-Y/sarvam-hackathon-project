'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
} from 'react';
import { Microphone, SpeakerHigh, Stop } from '@phosphor-icons/react';
import { record } from '@/lib/client/audio';
import { speak } from '@/lib/client/api';
import { LANGS, voicesFor, type Lang } from '@/lib/languages';

export function toast(message: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('toast', { detail: message }));
}

export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong';

export function Toaster() {
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const on = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      setMsg(detail ?? '');
      if (t) clearTimeout(t);
      t = setTimeout(() => setMsg(''), 5000);
    };
    window.addEventListener('toast', on);
    return () => {
      window.removeEventListener('toast', on);
      if (t) clearTimeout(t);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center md:bottom-6"
    >
      {msg && (
        <span className="max-w-sm rounded-full bg-ink px-4 py-2.5 text-center text-sm font-medium text-paper shadow-lg">
          {msg}
        </span>
      )}
    </div>
  );
}

type BtnProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
  onClick?: () => unknown;
  variant?: 'primary' | 'plain' | 'mor';
};

export function Button({
  onClick,
  variant = 'plain',
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}: BtnProps) {
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  async function handleClick() {
    if (!onClick || busy || disabled) return;
    setBusy(true);
    try {
      await onClick();
    } catch (e) {
      toast(errorText(e));
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  const variantClass =
    variant === 'primary' ? 'btn-primary' : variant === 'mor' ? 'btn-mor' : '';

  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || busy}
      aria-busy={busy}
      className={`btn ${variantClass} ${className}`}
      onClick={onClick ? handleClick : undefined}
    >
      {busy && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Card({
  children,
  letter,
  className = '',
}: {
  children: ReactNode;
  letter?: boolean;
  className?: string;
}) {
  return (
    <section className={`card ${letter ? 'airmail' : ''} ${className}`}>
      {children}
    </section>
  );
}

export function Title({ hi, en }: { hi: string; en: string }) {
  return (
    <header className="mb-4 px-1 text-center sm:mb-5">
      <h1 className="font-display text-3xl leading-tight text-sindoor sm:text-4xl">
        {hi}
      </h1>
      <div className="divider" />
      <p className="mx-auto max-w-xl text-sm text-muted sm:text-base">{en}</p>
    </header>
  );
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="mt-3 block space-y-1 text-sm font-semibold text-ink">
      <span>{label}</span>
      {children}
      {error && (
        <span role="alert" className="block text-xs font-normal text-sindoor">
          {error}
        </span>
      )}
    </label>
  );
}

export function LangSelect({
  value,
  onChange,
}: {
  value: Lang;
  onChange: (v: Lang) => void;
}) {
  return (
    <select
      className="input w-full"
      value={value}
      onChange={e => onChange(e.target.value as Lang)}
    >
      {LANGS.map(l => (
        <option key={l.code} value={l.code}>
          {l.native} · {l.name}
        </option>
      ))}
    </select>
  );
}

export function VoiceSelect({
  lang,
  value,
  onChange,
}: {
  lang: Lang;
  value: string;
  onChange: (v: string) => void;
}) {
  const options = useMemo(() => voicesFor(lang), [lang]);

  return (
    <select
      className="input w-full"
      value={value}
      onChange={e => onChange(e.target.value)}
    >
      {options.map(v => (
        <option key={v.id} value={v.id}>
          {v.label}
        </option>
      ))}
    </select>
  );
}

export function Player({
  blob,
  autoPlay = true,
}: {
  blob: Blob;
  autoPlay?: boolean;
}) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [url]);

  return (
    <audio
      controls
      autoPlay={autoPlay}
      src={url}
      className="mt-2.5 h-11 w-full rounded-xl"
    />
  );
}

export function Listen({
  text,
  lang,
  voice,
  label = 'सुनें · Listen',
}: {
  text: string;
  lang: Lang;
  voice?: string;
  label?: string;
}) {
  const [audioState, setAudioState] = useState<{ blob: Blob; seq: number } | null>(null);
  const seqRef = useRef(0);

  return (
    <div className="w-full sm:w-auto">
      <Button
        className="w-full justify-center sm:w-auto"
        onClick={async () => {
          const nextBlob = await speak(text, lang, voice);
          seqRef.current += 1;
          setAudioState({ blob: nextBlob, seq: seqRef.current });
        }}
      >
        <SpeakerHigh className="size-4 shrink-0" weight="bold" aria-hidden="true" />
        <span>{label}</span>
      </Button>
      {audioState && <Player key={audioState.seq} blob={audioState.blob} />}
    </div>
  );
}

export function MicButton({
  label,
  onAudio,
  maxSeconds = 120,
}: {
  label: string;
  onAudio: (b: Blob) => unknown;
  maxSeconds?: number;
}) {
  const [state, setState] = useState<'idle' | 'starting' | 'recording' | 'working'>('idle');
  const [secs, setSecs] = useState(0);
  const stopRef = useRef<null | (() => Promise<Blob>)>(null);
  const handler = useRef(onAudio);
  const alive = useRef(true);
  const finishing = useRef(false);

  useEffect(() => {
    handler.current = onAudio;
  });

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const stop = stopRef.current;
      stopRef.current = null;
      if (stop) {
        void stop().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (state !== 'recording') return;
    const t = setInterval(() => setSecs(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [state]);

  async function finish() {
    if (finishing.current) return;
    const stop = stopRef.current;
    if (!stop) return;
    finishing.current = true;
    stopRef.current = null;
    if (alive.current) setState('working');
    try {
      const audioBlob = await stop();
      if (alive.current) {
        await handler.current(audioBlob);
      }
    } catch (e) {
      toast(errorText(e));
    } finally {
      finishing.current = false;
      if (alive.current) setState('idle');
    }
  }

  async function start() {
    if (state !== 'idle') return;
    setState('starting');
    try {
      const stop = await record({
        maxSeconds,
        onAuto: () => {
          void finish();
        },
      });
      if (!alive.current) {
        void stop().catch(() => {});
        return;
      }
      stopRef.current = stop;
      setSecs(0);
      setState('recording');
    } catch (e) {
      toast(errorText(e));
      if (alive.current) setState('idle');
    }
  }

  return (
    <button
      type="button"
      aria-pressed={state === 'recording'}
      className={`mic inline-flex min-h-11 w-full items-center justify-center gap-2 sm:w-auto ${
        state === 'recording' ? 'mic-on' : ''
      }`}
      disabled={state === 'starting' || state === 'working'}
      onClick={() => (state === 'recording' ? void finish() : void start())}
    >
      {state === 'recording' ? (
        <>
          <Stop className="size-5 shrink-0" weight="fill" aria-hidden="true" />
          <span className="tabular-nums">{`रोकिए · Stop (${secs}s / ${maxSeconds}s)`}</span>
        </>
      ) : state === 'working' ? (
        <>
          <span className="spinner" aria-hidden="true" />
          <span>सुन रहे हैं… Working</span>
        </>
      ) : (
        <>
          <Microphone className="size-5 shrink-0" weight="fill" aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}