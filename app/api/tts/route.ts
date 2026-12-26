import { body, limit, respond, ApiError } from '@/lib/server/http';
import { ttsSchema } from '@/lib/schemas';
import { sanitizeSpokenText, textToSpeech } from '@/lib/server/sarvam';
import { safeVoice } from '@/lib/languages';

export const maxDuration = 60;

export const POST = (req: Request) =>
  respond(async () => {
    limit(req, 'tts', 30);
    const b = await body(req, ttsSchema);

    const spokenText = sanitizeSpokenText(b.text);
    if (!spokenText) {
      throw new ApiError(400, 'No readable text left after removing symbols.');
    }

    const speech = await textToSpeech(
      spokenText,
      b.language,
      safeVoice(b.speaker, b.language),
      b.pace
    );

    if (!speech?.audio) {
      throw new ApiError(502, 'Sarvam returned empty audio.');
    }

    return speech;
  });