import { check, limit, respond, ApiError } from '@/lib/server/http';
import { letterIdSchema } from '@/lib/schemas';
import { getLetter, isOwner, removeLetter, MAX_REPLIES } from '@/lib/server/letters';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

/** Anyone with the link sees the letter. Only the sender's token shows the replies. */
export const GET = (req: Request, { params }: Ctx) =>
  respond(async () => {
    limit(req, 'letter-read', 60);
    const id = check(letterIdSchema, (await params).id);
    const letter = await getLetter(id);
    const token = req.headers.get('x-owner-token')?.trim() || null;

    if (token !== null) {
      if (!isOwner(letter, token)) {
        throw new ApiError(403, 'Invalid sender token for this letter.');
      }
      // The sender already has the audio, so leave it out and stay under serverless response limits.
      return { id: letter._id, replies: letter.replies };
    }

    const { _id, from, to, text, language, festival, audio, mime, createdAt, expiresAt, replies } = letter;
    return {
      id: _id,
      from,
      to,
      text,
      language,
      festival,
      audio,
      mime,
      createdAt,
      expiresAt,
      replyCount: replies.length,
      maxReplies: MAX_REPLIES,
    };
  });

export const DELETE = (req: Request, { params }: Ctx) =>
  respond(async () => {
    limit(req, 'letter-delete', 20);
    const id = check(letterIdSchema, (await params).id);
    const letter = await getLetter(id);
    const token = req.headers.get('x-owner-token')?.trim() || null;

    if (!isOwner(letter, token)) {
      throw new ApiError(403, 'Only the sender can delete this letter.');
    }

    await removeLetter(letter._id);
    return { ok: true };
  });