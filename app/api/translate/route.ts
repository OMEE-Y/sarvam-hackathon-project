import { body, limit, respond, ApiError } from '@/lib/server/http';
import { translateSchema } from '@/lib/schemas';
import { translate } from '@/lib/server/sarvam';

export const maxDuration = 60;

export const POST = (req: Request) =>
  respond(async () => {
    limit(req, 'translate', 30);
    const b = await body(req, translateSchema);
    if (!b.text.trim()) {
      throw new ApiError(400, 'Enter some text to translate.');
    }

    const translated = (await translate(b)).trim();
    return { text: translated || b.text.trim() };
  });