import { body, limit, respond, ApiError } from '@/lib/server/http';
import { ttsSchema } from '@/lib/schemas';
import { textToSpeech } from '@/lib/server/sarvam';
import { safeVoice } from '@/lib/languages';

export const maxDuration = 60;

/**
 * Strips Markdown & formatting symbols (#, *, _, `, ~, >, |) so TTS
 * speaks natural words/punctuation instead of reading symbol names aloud.
 */
function cleanForSpeech(input: string): string {
  return input
    .replace(/```[\s\S]*?```/g, ' ') // remove fenced code blocks
    .replace(/`([^`]*)`/g, '$1') // unwrap inline code
    .replace(/^\s{0,3}#{1,6}\s+/gm, '') // strip leading # headings
    .replace(/^\s*>\s?/gm, '') // strip blockquote >
    .replace(/^\s*[-*+]\s+/gm, '') // strip bullet markers
    .replace(/[*_~|#\\]+/g, ' ') // strip stray markdown/symbol characters
    .replace(/[ \t]+([.,!?;:।॥])/g, '$1') // remove stray spaces before punctuation
    .replace(/[ \t]+/g, ' ') // collapse horizontal spaces
    .replace(/\n{3,}/g, '\n\n') // collapse excessive newlines
    .trim();
}

export const POST = (req: Request) =>
  respond(async () => {
    limit(req, 'tts', 30);
    const b = await body(req, ttsSchema);

    const spokenText = cleanForSpeech(b.text);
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