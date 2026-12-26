import { body, limit, respond, ApiError } from '@/lib/server/http';
import { sttSchema } from '@/lib/schemas';
import { speechToText } from '@/lib/server/sarvam';

export const maxDuration = 60;

export const POST = (req: Request) =>
  respond(async () => {
    limit(req, 'stt', 30);
    const b = await body(req, sttSchema);
    const result = await speechToText(b.audio, b.language, b.mimeType || 'audio/wav');
    const transcript = (result?.transcript ?? '').trim();

    if (!transcript) {
      throw new ApiError(422, 'Could not hear clear speech. Please try again.');
    }

    return {
      transcript,
      language: result.language,
    };
  });