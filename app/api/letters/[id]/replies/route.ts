import { body, check, limit, respond, ApiError } from '@/lib/server/http';
import { letterIdSchema, replySchema } from '@/lib/schemas';
import { addReply, getLetter, newId, MAX_REPLIES } from '@/lib/server/letters';
import { speechToText, translate } from '@/lib/server/sarvam';
import type { Lang } from '@/lib/languages';

export const maxDuration = 60;

export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  respond(async () => {
    limit(req, 'reply', 6);
    const id = check(letterIdSchema, (await params).id);
    const b = await body(req, replySchema);

    const letter = await getLetter(id);
    if (letter.replies.length >= MAX_REPLIES) {
      throw new ApiError(409, `This letter already has ${MAX_REPLIES} replies.`);
    }

    const hasAudio = Boolean(b.audio);
    const typedText = b.text;

    let audio = '';
    let mime = '';
    let transcript = typedText;
    let sourceLang = 'auto';

    if (hasAudio && b.audio) {
      audio = b.audio;
      mime = (b.mime || b.mimeType || 'audio/wav').split(';')[0]?.trim() || 'audio/wav';
      const heard = await speechToText(audio, 'unknown', mime);
      transcript = heard.transcript.trim();
      sourceLang = heard.language ?? 'auto';
      if (!transcript && !typedText) {
        throw new ApiError(422, 'Could not hear any words. Try again, a bit louder.');
      }
      if (!transcript) {
        transcript = typedText;
        sourceLang = 'auto';
      }
    }

    let translatedText = transcript;
    if (sourceLang !== letter.senderLanguage) {
      try {
        translatedText = await translate({
          text: transcript,
          source: sourceLang,
          target: letter.senderLanguage as Lang,
        });
      } catch {
        translatedText = transcript;
      }
    }

    const translated = translatedText || transcript;
    const replyCount = await addReply(id, {
      id: newId(),
      at: Date.now(),
      audio,
      mime: mime || undefined,
      transcript,
      translated,
      language: sourceLang,
    });

    return {
      ok: true,
      transcript,
      translated,
      replyCount,
      maxReplies: MAX_REPLIES,
    };
  });