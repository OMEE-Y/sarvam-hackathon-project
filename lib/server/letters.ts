// Shared letters: MongoDB when MONGODB_URI is set, otherwise JSON files in .data (local only).
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { ApiError } from './http';
import { sharingReady } from './env';

export type Reply = {
  id: string;
  at: number;
  audio: string;
  mime?: string;
  transcript: string;
  translated: string;
  language: string | null;
};

export type Letter = {
  _id: string;
  owner: string;
  from: string;
  to: string;
  text: string;
  language: string;
  senderLanguage: string;
  festival: string;
  audio: string;
  mime: string;
  createdAt: number;
  expiresAt: Date;
  replies: Reply[];
};

export const DAYS = 14;
export const MAX_REPLIES = 3;

const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

export function assertValidId(id: string): string {
  if (typeof id !== 'string' || !ID_RE.test(id)) {
    throw new ApiError(400, 'Invalid letter link.');
  }
  return id;
}

export const newId = () => randomBytes(16).toString('base64url');

export const hashToken = (t: string) =>
  createHash('sha256').update(t).digest('hex');

export function isOwner(letter: Pick<Letter, 'owner'>, token: string | null) {
  if (!token || typeof letter.owner !== 'string') return false;
  const a = Buffer.from(hashToken(token), 'utf8');
  const b = Buffer.from(letter.owner, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

const dir = () => process.env.DATA_DIR ?? join(process.cwd(), '.data');

let queue: Promise<unknown> = Promise.resolve();
const locked = <T>(fn: () => Promise<T>): Promise<T> => {
  const p = queue.then(fn, fn);
  queue = p.catch(() => {});
  return p;
};

let client: Promise<import('mongodb').MongoClient> | null = null;

async function collection() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new ApiError(503, 'Share links need MONGODB_URI on the deployed server.');
  }

  client ??= import('mongodb')
    .then(async ({ MongoClient }) => {
      const c = await new MongoClient(uri, {
        serverSelectionTimeoutMS: 8000,
      }).connect();
      await c
        .db('chitthi')
        .collection('letters')
        .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      return c;
    })
    .catch(e => {
      client = null;
      console.error(e);
      throw new ApiError(503, 'Could not reach the database. Check MONGODB_URI.');
    });

  return (await client).db('chitthi').collection<Letter>('letters');
}

function ready() {
  if (!sharingReady()) {
    throw new ApiError(503, 'Share links need MONGODB_URI on the deployed server.');
  }
  return Boolean(process.env.MONGODB_URI?.trim());
}

const file = (id: string) => join(dir(), `${assertValidId(id)}.json`);

export async function createLetter(letter: Letter) {
  assertValidId(letter._id);
  if (ready()) {
    await (await collection()).insertOne(letter);
    return;
  }
  await locked(async () => {
    await mkdir(dir(), { recursive: true });
    await writeFile(file(letter._id), JSON.stringify(letter), 'utf8');
  });
}

export async function getLetter(id: string): Promise<Letter> {
  const safeId = assertValidId(id);
  const usingMongo = ready();
  let letter: Letter | null = null;

  if (usingMongo) {
    const doc = await (await collection()).findOne({ _id: safeId });
    letter = doc
      ? {
          ...doc,
          expiresAt: new Date(doc.expiresAt),
          replies: Array.isArray(doc.replies) ? doc.replies : [],
        }
      : null;
  } else {
    try {
      const raw = JSON.parse(await readFile(file(safeId), 'utf8'));
      letter = raw
        ? {
            ...raw,
            expiresAt: new Date(raw.expiresAt),
            replies: Array.isArray(raw.replies) ? raw.replies : [],
          }
        : null;
    } catch {
      letter = null;
    }
  }

  if (!letter) {
    throw new ApiError(404, 'This letter has expired or was removed.');
  }

  if (new Date(letter.expiresAt).getTime() <= Date.now()) {
    if (!usingMongo) {
      await rm(file(safeId), { force: true }).catch(() => {});
    }
    throw new ApiError(404, 'This letter has expired or was removed.');
  }

  return letter;
}

export async function addReply(id: string, reply: Reply): Promise<number> {
  const safeId = assertValidId(id);
  const full = new ApiError(409, `This letter already has ${MAX_REPLIES} replies.`);
  const expiredOrMissing = new ApiError(
    404,
    'This letter has expired or was removed.'
  );

  if (ready()) {
    const col = await collection();
    const now = new Date();
    const updated = await col.findOneAndUpdate(
      {
        _id: safeId,
        expiresAt: { $gt: now },
        [`replies.${MAX_REPLIES - 1}`]: { $exists: false },
      },
      { $push: { replies: reply } },
      { returnDocument: 'after', projection: { replies: 1 } }
    );

    if (updated) {
      return Array.isArray(updated.replies) ? updated.replies.length : 1;
    }

    const existing = await col.findOne(
      { _id: safeId },
      { projection: { _id: 1, expiresAt: 1, replies: 1 } }
    );
    if (!existing || new Date(existing.expiresAt).getTime() <= Date.now()) {
      throw expiredOrMissing;
    }
    if ((existing.replies?.length ?? 0) >= MAX_REPLIES) {
      throw full;
    }
    throw expiredOrMissing;
  }

  return locked(async () => {
    const letter = await getLetter(safeId);
    if (letter.replies.length >= MAX_REPLIES) throw full;
    letter.replies.push(reply);
    await writeFile(file(safeId), JSON.stringify(letter), 'utf8');
    return letter.replies.length;
  });
}

export async function removeLetter(id: string) {
  const safeId = assertValidId(id);
  if (ready()) {
    await (await collection()).deleteOne({ _id: safeId });
    return;
  }
  await locked(async () => {
    await rm(file(safeId), { force: true });
  });
}