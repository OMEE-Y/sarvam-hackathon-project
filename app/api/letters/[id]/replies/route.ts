import { check, limit, respond, ApiError } from '@/lib/server/http';
import { letterIdSchema, replySchema } from '@/lib/schemas';
import { addReply, getLetter, newId, MAX_REPLIES } from '@/lib/server/letters';
import { speechToText, translate } from '@/lib/server/sarvam';
import type { Lang } from '@/lib/languages';

export const maxDuration = 60;

export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  respond(async () => {
    limit(req, 'reply', 6);
    const id = check(letterIdSchema, (await params).id);
    const raw = await req.json().catch(() => null);
    if (!raw || typeof raw !== 'object') {
      throw new ApiError(400, 'Invalid request body.');
    }

    const letter = await getLetter(id);
    if (letter.replies.length >= MAX_REPLIES) {
      throw new ApiError(409, `This letter already has ${MAX_REPLIES} replies.`);
    }

    const hasAudio = typeof raw.audio === 'string' && raw.audio.trim().length > 0;
    const typedText = typeof raw.text === 'string' ? raw.text.trim() : '';

    if (!hasAudio && !typedText) {
      throw new ApiError(400, 'Please record a voice reply or type a message.');
    }

    let audio = '';
    let transcript = typedText;
    let sourceLang: string = letter.language ?? 'auto';

    if (hasAudio) {
      const parsed = check(replySchema, { audio: raw.audio, mime: raw.mime });
      audio = parsed.audio;
      const heard = await speechToText(
        audio,
        'unknown',
        typeof raw.mime === 'string' && raw.mime.trim() ? raw.mime.trim() : 'audio/webm'
      );
      transcript = heard.transcript.trim();
      sourceLang = heard.language ?? 'auto';
      if (!transcript && !typedText) {
        throw new ApiError(422, 'Could not hear any words. Try again, a bit louder.');
      }
      if (!transcript) {
        transcript = typedText;
      }
    }

    const translatedText = await translate({
      text: transcript,
      source: sourceLang,
      target: letter.senderLanguage as Lang,
    });

    await addReply(id, {
      id: newId(),
      at: Date.now(),
      audio,
      transcript,
      translated: translatedText || transcript,
      language: sourceLang,
    });

    return { ok: true, transcript };
  });