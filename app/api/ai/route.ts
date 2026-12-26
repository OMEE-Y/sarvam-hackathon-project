import { z } from 'zod';
import { body, limit, respond, ApiError } from '@/lib/server/http';
import { aiSchema } from '@/lib/schemas';
import { buildMessages, parseJson } from '@/lib/server/prompts';
import { chat } from '@/lib/server/sarvam';

export const maxDuration = 60;

const startersDataSchema = z.array(
  z.object({
    q: z.string().min(1),
    en: z.string().min(1),
  })
);

const storyDataSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  tags: z.array(z.string().min(1)).min(1),
});

const repliesDataSchema = z.array(
  z
    .string()
    .transform(s =>
      s
        .replace(/^\s*(?:\d+[.)]\s*|[-•*]\s*)/, '')
        .replace(/^["'“”]+|["'“”]+$/g, '')
        .trim()
    )
    .pipe(z.string().min(1))
);

function fallbackReplies(rawText: string): string[] | null {
  const lines = rawText
    .split(/\r?\n/)
    .map(line =>
      line
        .replace(/^\s*(?:\d+[.)]\s*|[-•*]\s*)/, '')
        .replace(/^["'“”]+|["'“”]+$/g, '')
        .trim()
    )
    .filter(Boolean)
    .slice(0, 3);
  return lines.length > 0 ? lines : null;
}

function validateTaskData(task: z.output<typeof aiSchema>['task'], rawText: string) {
  if (!['starters', 'story', 'replies'].includes(task)) return null;
  const parsed = parseJson(rawText);

  if (task === 'starters') {
    if (parsed === null) return null;
    const res = startersDataSchema.safeParse(parsed);
    return res.success ? res.data : null;
  }

  if (task === 'story') {
    if (parsed !== null) {
      const res = storyDataSchema.safeParse(parsed);
      if (res.success) return res.data;
    }
    const clean = rawText.trim();
    if (!clean) return null;
    const firstLine = clean.split(/\r?\n/)[0]?.slice(0, 60).trim() || 'Family memory';
    return {
      title: firstLine,
      summary: clean.slice(0, 280),
      tags: ['family', 'memory'],
    };
  }

  if (parsed !== null) {
    const res = repliesDataSchema.safeParse(parsed);
    if (res.success && res.data.length > 0) return res.data.slice(0, 3);
  }
  return fallbackReplies(rawText);
}

export async function POST(req: Request) {
  return respond(async () => {
    limit(req, 'ai', 20);
    const b = await body(req, aiSchema);
    if (b.task !== 'starters' && !b.text.trim()) {
      throw new ApiError(400, 'Write something first');
    }

    const text = await chat(buildMessages(b), b.task);
    const data = validateTaskData(b.task, text);
    return { text, data };
  });
}