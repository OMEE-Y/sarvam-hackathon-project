import { body, check, limit, respond, ApiError } from '@/lib/server/http';
import { jobIdSchema, scanSchema } from '@/lib/schemas';
import { scanStatus, startScan } from '@/lib/server/sarvam';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export const POST = (req: Request) =>
  respond(async () => {
    limit(req, 'scan', 6);
    const b = await body(req, scanSchema);
    const jobId = await startScan(b.file, b.type, b.language);

    if (!jobId) {
      throw new ApiError(502, 'Could not start document scan job.');
    }

    return { jobId };
  });

export const GET = (req: Request) =>
  respond(async () => {
    limit(req, 'scan-status', 40);
    const rawJobId = new URL(req.url).searchParams.get('jobId')?.trim();
    if (!rawJobId) {
      throw new ApiError(400, 'Missing jobId');
    }

    const jobId = check(jobIdSchema, rawJobId);
    return scanStatus(jobId);
  });