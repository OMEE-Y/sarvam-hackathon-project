import { body, limit, respond, ApiError } from '@/lib/server/http';
import { letterSchema } from '@/lib/schemas';
import { textToSpeech } from '@/lib/server/sarvam';
import { createLetter, hashToken, newId, DAYS } from '@/lib/server/letters';
import { sharingReady } from '@/lib/server/env';
import { safeVoice } from '@/lib/languages';

export const maxDuration = 60;

export const POST = (req: Request) =>
  respond(async () => {
    limit(req, 'letters', 8);
    const b = await body(req, letterSchema);
    if (!sharingReady()) {
      throw new ApiError(503, 'Share links need MONGODB_URI on the deployed server.');
    }

    // Audio is generated here, so nobody can host their own files on your domain.
    const speech = await textToSpeech(b.text, b.language, safeVoice(b.speaker, b.language), b.pace);
    if (!speech.audio) throw new ApiError(502, 'Sarvam returned empty audio.');

    const id = newId();
    const token = newId();
    const now = Date.now();
    const expiresAt = new Date(now + DAYS * 864e5);

    await createLetter({
      _id: id,
      owner: hashToken(token),
      from: b.from,
      to: b.to,
      text: b.text,
      language: b.language,
      senderLanguage: b.senderLanguage,
      festival: b.festival,
      ...speech,
      createdAt: now,
      expiresAt,
      replies: [],
    });

    return { id, token, expiresAt };
  });