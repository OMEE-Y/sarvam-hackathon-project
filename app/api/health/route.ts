import { respond, limit } from '@/lib/server/http';
import { isDemo, sharingReady } from '@/lib/server/env';

export const dynamic = 'force-dynamic';

export const GET = (req: Request) =>
  respond(async () => {
    limit(req, 'health', 60);
    const demo = isDemo();
    const hasSarvamKey = Boolean(process.env.SARVAM_API_KEY?.trim());

    return {
      demo,
      ready: demo || hasSarvamKey,
      sharing: sharingReady(),
    };
  });