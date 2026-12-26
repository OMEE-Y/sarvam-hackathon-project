import { z } from 'zod';

const MAX_BODY_BYTES = 4_500_000;
const WINDOW_MS = 60_000;
const MAX_BUCKETS = 5_000;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

const hits = new Map<string, number[]>();

function pruneHits(now: number) {
  for (const [key, list] of hits.entries()) {
    const active = list.filter(t => now - t < WINDOW_MS);
    if (active.length === 0) hits.delete(key);
    else hits.set(key, active);
  }
}

/** Soft per-instance limiter so a shared link can't drain the key in a minute. */
export function limit(req: Request, bucket: string, max: number) {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = req.headers.get('x-real-ip')?.trim();
  const ip = forwarded || realIp || 'local';
  const now = Date.now();
  const key = `${bucket}:${ip}`;

  if (hits.size > MAX_BUCKETS) pruneHits(now);
  if (hits.size > MAX_BUCKETS) {
    const oldestKey = hits.keys().next().value;
    if (oldestKey) hits.delete(oldestKey);
  }

  const list = (hits.get(key) ?? []).filter(t => now - t < WINDOW_MS);
  list.push(now);
  hits.set(key, list);

  if (list.length > max) {
    throw new ApiError(429, 'Slow down a little, try again in a minute.');
  }
}

export async function body<S extends z.ZodType>(req: Request, schema: S): Promise<z.output<S>> {
  // Requiring JSON means other websites can't post here without a CORS preflight.
  const ct = req.headers.get('content-type')?.toLowerCase() ?? '';
  if (!ct.includes('application/json')) {
    throw new ApiError(415, 'Send JSON');
  }

  const rawLen = Number(req.headers.get('content-length') ?? 0);
  if (Number.isFinite(rawLen) && rawLen > MAX_BODY_BYTES) {
    throw new ApiError(413, 'That file is too large');
  }

  const raw = await req.text();
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    throw new ApiError(413, 'That file is too large');
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new ApiError(400, 'Invalid JSON');
  }

  return check(schema, json);
}

export function check<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const r = schema.safeParse(value);
  if (!r.success) {
    throw new ApiError(400, r.error.issues[0]?.message ?? 'Invalid input');
  }
  return r.data;
}

export async function respond(fn: () => Promise<unknown>): Promise<Response> {
  const headers: Record<string, string> = { 'cache-control': 'no-store' };
  try {
    return Response.json(await fn(), { headers });
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 429) {
        headers['retry-after'] = String(Math.ceil(WINDOW_MS / 1000));
      }
      return Response.json({ error: e.message }, { status: e.status, headers });
    }
    console.error('[chitthi-api]', e);
    return Response.json(
      { error: 'Something broke on the server. Try again.' },
      { status: 500, headers }
    );
  }
}