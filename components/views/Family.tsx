'use client';

import { useState } from 'react';
import {
  Button,
  Card,
  Field,
  LangSelect,
  Title,
  VoiceSelect,
  toast,
} from '@/components/ui';
import { update, useDb, uid, type Db, type Member } from '@/lib/client/store';
import { memberSchema, profileSchema } from '@/lib/schemas';
import { dueIn, birthdayIn, streak } from '@/lib/client/dates';
import { download } from '@/lib/client/api';
import { langNative, safeVoice, type Lang } from '@/lib/languages';

type Errors = Record<string, string>;

const errorsOf = (issues: { path: PropertyKey[]; message: string }[]) =>
  Object.fromEntries(issues.map(i => [String(i.path[0] ?? 'form'), i.message]));

function Profile() {
  const db = useDb();
  const [p, setP] = useState(db.profile);
  const [errors, setErrors] = useState<Errors>({});

  return (
    <Card>
      <form
        noValidate
        onSubmit={e => {
          e.preventDefault();
          const r = profileSchema.safeParse(p);
          if (!r.success) {
            setErrors(errorsOf(r.error.issues));
            return;
          }
          setErrors({});
          update(d => ({ ...d, profile: r.data }));
          toast('सहेज लिया · Saved');
        }}
      >
        <h2 className="font-display text-xl">मेरे बारे में · About me</h2>
        <div className="grid gap-x-3 sm:grid-cols-3">
          <Field label="मेरा नाम · My name" error={errors.name}>
            <input
              className="input"
              value={p.name}
              maxLength={40}
              onChange={e => setP(prev => ({ ...prev, name: e.target.value }))}
            />
          </Field>
          <Field label="मेरी भाषा · My language">
            <LangSelect
              value={p.lang}
              onChange={lang => setP(prev => ({ ...prev, lang }))}
            />
          </Field>
          <Field label="मैं · I am (for verb forms)">
            <select
              className="input"
              value={p.gender}
              onChange={e =>
                setP(prev => ({
                  ...prev,
                  gender: e.target.value as 'Male' | 'Female',
                }))
              }
            >
              <option value="Male">पुरुष · Male</option>
              <option value="Female">महिला · Female</option>
            </select>
          </Field>
        </div>
        <div className="row">
          <button className="btn btn-primary" type="submit">
            सहेजें · Save
          </button>
        </div>
      </form>
    </Card>
  );
}

type MemberFormState = {
  name: string;
  relation: string;
  lang: Lang;
  voice: string;
  phone: string;
  every: string;
  birthday: string;
  notes: string;
};

const empty = (lang: Lang): MemberFormState => ({
  name: '',
  relation: '',
  lang,
  voice: 'priya',
  phone: '',
  every: '7',
  birthday: '',
  notes: '',
});

const toFormState = (member: Member | null, defaultLang: Lang): MemberFormState =>
  member
    ? {
        name: member.name,
        relation: member.relation,
        lang: member.lang,
        voice: safeVoice(member.voice, member.lang),
        phone: member.phone,
        every: String(member.every),
        birthday: member.birthday,
        notes: member.notes,
      }
    : empty(defaultLang);

function MemberForm({ member, done }: { member: Member | null; done: () => void }) {
  const db = useDb();
  const [f, setF] = useState<MemberFormState>(() => toFormState(member, db.profile.lang));
  const [errors, setErrors] = useState<Errors>({});

  function setField<K extends keyof MemberFormState>(key: K, val: MemberFormState[K]) {
    setF(prev => {
      if (key === 'lang') {
        const nextLang = val as Lang;
        return {
          ...prev,
          lang: nextLang,
          voice: safeVoice(prev.voice, nextLang),
        };
      }
      return { ...prev, [key]: val };
    });
  }

  return (
    <Card letter>
      <form
        noValidate
        onSubmit={e => {
          e.preventDefault();
          const cleanedVoice = safeVoice(f.voice, f.lang);
          const r = memberSchema.safeParse({ ...f, voice: cleanedVoice });
          if (!r.success) {
            setErrors(errorsOf(r.error.issues));
            return;
          }
          update(d => ({
            ...d,
            family: member
              ? d.family.map(m => (m.id === member.id ? { ...m, ...r.data } : m))
              : [...d.family, { id: uid(), ...r.data }],
          }));
          setErrors({});
          setF(empty(db.profile.lang));
          toast('सहेज लिया · Saved');
          done();
        }}
      >
        <h2 className="font-display text-xl">
          {member ? 'बदलें · Edit' : 'नया सदस्य · Add family member'}
        </h2>
        <div className="grid gap-x-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="नाम · Name" error={errors.name}>
            <input
              className="input"
              value={f.name}
              maxLength={60}
              onChange={e => setField('name', e.target.value)}
            />
          </Field>
          <Field label="रिश्ता · Relation">
            <input
              className="input"
              value={f.relation}
              maxLength={40}
              placeholder="नानी, Papa, दोस्त"
              onChange={e => setField('relation', e.target.value)}
            />
          </Field>
          <Field label="उनकी भाषा · Their language">
            <LangSelect value={f.lang} onChange={l => setField('lang', l)} />
          </Field>
          <Field label="आवाज़ · Voice">
            <VoiceSelect
              lang={f.lang}
              value={safeVoice(f.voice, f.lang)}
              onChange={v => setField('voice', v)}
            />
          </Field>
          <Field label="फ़ोन · Phone" error={errors.phone}>
            <input
              className="input"
              type="tel"
              value={f.phone}
              maxLength={17}
              onChange={e => setField('phone', e.target.value)}
            />
          </Field>
          <Field label="हर कितने दिन · Call every (days)" error={errors.every}>
            <input
              className="input"
              type="number"
              min={1}
              max={90}
              value={f.every}
              onChange={e => setField('every', e.target.value)}
            />
          </Field>
          <Field label="जन्मदिन · Birthday" error={errors.birthday}>
            <input
              className="input"
              type="date"
              value={f.birthday}
              onChange={e => setField('birthday', e.target.value)}
            />
          </Field>
        </div>
        <Field label="याद रखने की बातें · Notes">
          <textarea
            className="input"
            value={f.notes}
            maxLength={800}
            placeholder="Loves gardening, knee hurts in winter…"
            onChange={e => setField('notes', e.target.value)}
          />
        </Field>
        <div className="row">
          <button className="btn btn-primary" type="submit">
            सहेजें · Save
          </button>
          {member && <Button onClick={done}>रद्द · Cancel</Button>}
        </div>
      </form>
    </Card>
  );
}

function ics(p: Member) {
  const d = new Date(Date.now() + Math.max(0, dueIn(p)) * 864e5);
  const day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
    d.getDate()
  ).padStart(2, '0')}`;
  const name = p.name.replace(/[,;\\\r\n]/g, ' ');
  return new Blob(
    [
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Chitthi//EN',
        'BEGIN:VEVENT',
        `UID:${p.id}@chitthi`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
        `DTSTART:${day}T190000`,
        'DURATION:PT20M',
        `RRULE:FREQ=DAILY;INTERVAL=${p.every}`,
        `SUMMARY:Call ${name}`,
        'BEGIN:VALARM',
        'TRIGGER:PT0M',
        'ACTION:DISPLAY',
        `DESCRIPTION:Call ${name}`,
        'END:VALARM',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n'),
    ],
    { type: 'text/calendar' }
  );
}

function Backup() {
  const db = useDb();
  return (
    <details className="card">
      <summary className="cursor-pointer font-semibold">
        बैकअप · Backup and restore
      </summary>
      <p className="text-muted">
        Text data only. Audio and private inbox keys are included in neither.
      </p>
      <div className="row">
        <Button
          onClick={() =>
            download(
              new Blob(
                [
                  JSON.stringify(
                    { ...db, letters: db.letters.map(({ token, ...l }) => l) },
                    null,
                    2
                  ),
                ],
                { type: 'application/json' }
              ),
              'chitthi-backup.json'
            )
          }
        >
          Export
        </Button>
      </div>
      <Field label="Import a backup (replaces current data)">
        <input
          className="input"
          type="file"
          accept="application/json"
          onChange={async e => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              const d = JSON.parse(await file.text()) as Db;
              const ok =
                profileSchema.safeParse({ ...d.profile, name: d.profile?.name || 'x' })
                  .success &&
                [d.family, d.letters, d.stories, d.calls].every(Array.isArray) &&
                d.family.every(
                  m => typeof m?.id === 'string' && memberSchema.safeParse(m).success
                ) &&
                d.stories.every(
                  s => typeof s?.text === 'string' && Array.isArray(s.tags)
                ) &&
                d.letters.every(l => typeof l?.text === 'string') &&
                d.calls.every(c => typeof c?.at === 'number');
              if (!ok) throw new Error();
              if (confirm('Replace everything with this backup?')) {
                update(() => d);
                toast('Restored');
              }
            } catch {
              toast('That is not a valid Chitthi backup.');
            }
            e.target.value = '';
          }}
        />
      </Field>
    </details>
  );
}

export function Family() {
  const db = useDb();
  const [editing, setEditing] = useState<Member | null>(null);
  const stats = [
    [streak([...db.calls, ...db.letters].map(x => x.at)), 'दिन · streak'],
    [db.calls.length, 'कॉल · calls'],
    [db.letters.length, 'चिट्ठी · letters'],
  ] as const;

  return (
    <>
      <Title hi="मेरा परिवार" en="Who is waiting to hear from you?" />
      <div className="grid grid-cols-3 gap-2 text-center">
        {stats.map(([n, l]) => (
          <div
            key={l}
            className="rounded-t-[3rem] rounded-b-xl border-2 border-genda bg-card px-1 pb-2 pt-4"
          >
            <b className="block font-display text-3xl text-sindoor">{n}</b>
            <span className="text-sm">{l}</span>
          </div>
        ))}
      </div>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {[...db.family]
          .sort((a, b) => dueIn(a) - dueIn(b))
          .map(p => {
            const due = dueIn(p);
            const bday = birthdayIn(p.birthday);
            const tel = p.phone.replace(/[^+\d]/g, '');
            return (
              <Card
                key={p.id}
                className={`border-l-[6px] ${
                  due <= 0 ? 'border-l-sindoor' : 'border-l-mor'
                }`}
              >
                <h2 className="font-display text-xl">
                  {p.name} · {p.relation || 'family'}
                </h2>
                <p className="text-sm text-muted">
                  {langNative(p.lang)} ·{' '}
                  {due <= 0
                    ? 'आज बात कीजिए · call today'
                    : `${due} दिन में · in ${due} days`}
                </p>
                {bday !== null && bday <= 30 && (
                  <p>
                    {bday === 0
                      ? '🎂 आज जन्मदिन है! Birthday today!'
                      : `🎂 जन्मदिन ${bday} दिन में · birthday in ${bday} days`}
                  </p>
                )}
                {p.notes && <p className="break-words">{p.notes}</p>}
                <div className="row">
                  {tel && (
                    <a className="btn" href={`tel:${tel}`}>
                      📞 Call
                    </a>
                  )}
                  <Button
                    variant="mor"
                    onClick={() =>
                      update(d => ({
                        ...d,
                        family: d.family.map(m =>
                          m.id === p.id ? { ...m, lastCalled: Date.now() } : m
                        ),
                        calls: [...d.calls, { who: p.id, at: Date.now() }],
                      }))
                    }
                  >
                    ✓ बात हो गई
                  </Button>
                  <a className="btn" href={`#write?to=${p.id}`}>
                    ✉ चिट्ठी
                  </a>
                  <a className="btn" href={`#ideas?to=${p.id}`}>
                    💬 सवाल
                  </a>
                  <Button onClick={() => download(ics(p), 'call-reminder.ics')}>
                    ⏰ Reminder
                  </Button>
                  <Button
                    onClick={() => {
                      setEditing(p);
                      document.getElementById('member-form')?.scrollIntoView();
                    }}
                  >
                    ✎ Edit
                  </Button>
                  <Button
                    onClick={() => {
                      if (confirm(`Remove ${p.name}?`)) {
                        update(d => ({
                          ...d,
                          family: d.family.filter(m => m.id !== p.id),
                        }));
                      }
                    }}
                  >
                    हटाएँ
                  </Button>
                </div>
              </Card>
            );
          })}
      </div>
      <div id="member-form" className="scroll-mt-20">
        <MemberForm
          key={editing?.id ?? 'new'}
          member={editing}
          done={() => setEditing(null)}
        />
      </div>
      <Profile key={db.profile.name + db.profile.lang} />
      <Backup />
    </>
  );
}

export function NeedFamily() {
  return (
    <Card>
      <p>पहले परिवार जोड़िए। Add one family member first.</p>
      <div className="row">
        <a className="btn btn-primary" href="#family">
          परिवार जोड़ें · Add family
        </a>
      </div>
    </Card>
  );
}