import { respond, limit } from '@/lib/server/http';
import { isDemo, sharingReady } from '@/lib/server/env';
import { LANGS } from '@/lib/languages';

export const dynamic = 'force-dynamic';

export const GET = (req: Request) =>
  respond(async () => {
    limit(req, 'health', 60);
    const demo = isDemo();
    const hasSarvamKey = Boolean(process.env.SARVAM_API_KEY?.trim());
    const hasMongo = Boolean(process.env.MONGODB_URI?.trim());

    return {
      demo,
      ready: demo || hasSarvamKey,
      sharing: sharingReady(),
      storage: hasMongo ? 'mongodb' : 'local',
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