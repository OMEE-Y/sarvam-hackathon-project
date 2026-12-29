import { respond, limit } from '@/lib/server/http';
import { isDemo, sharingReady } from '@/lib/server/env';
import { LANGS } from '@/lib/languages';

export const dynamic = 'force-dynamic';

type DatabaseState = 'ok' | 'down' | 'off';

async function checkMongo(uri: string | undefined): Promise<DatabaseState> {
  const trimmed = uri?.trim();
  if (!trimmed) return 'off';

  let client: { close: () => Promise<void> } | null = null;
  try {
    const { MongoClient } = await import('mongodb');
    const mongoClient = new MongoClient(trimmed, {
      serverSelectionTimeoutMS: 2500,
      connectTimeoutMS: 2500,
    });
    client = mongoClient;
    await mongoClient.connect();
    await mongoClient.db().command({ ping: 1 });
    return 'ok';
  } catch {
    return 'down';
  } finally {
    await client?.close().catch(() => {});
  }
}

export const GET = (req: Request) =>
  respond(async () => {
    limit(req, 'health', 60);
    const demo = isDemo();
    const hasSarvamKey = Boolean(process.env.SARVAM_API_KEY?.trim());
    const hasMongo = Boolean(process.env.MONGODB_URI?.trim());
    const database = await checkMongo(process.env.MONGODB_URI);

    return {
      demo,
      ready: demo || hasSarvamKey,
      sharing: sharingReady(),
      storage: hasMongo ? 'mongodb' : 'local',
      database,
      languages: LANGS.length,
      products: [
        'saaras:v3',
        'mayura:v1',
        'bulbul:v3',
        'bulbul:v4-flash',
        'sarvam-105b',
        'doc-ai',
        'transliterate',
      ],
      timestamp: new Date().toISOString(),
    };
  });