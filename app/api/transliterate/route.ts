import { body, limit, respond } from '@/lib/server/http';
import { translitSchema } from '@/lib/schemas';
import { transliterate } from '@/lib/server/sarvam';

export const maxDuration = 60;

export const POST = (req: Request) =>
  respond(async () => {
    limit(req, 'translit', 30);
    const b = await body(req, translitSchema);
    const text = (await transliterate(b.text, b.source, b.target)).trim();
    return { text: text || b.text };
  });