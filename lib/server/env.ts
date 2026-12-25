import { ApiError } from './http';

export const isDemo = () => process.env.DEMO === '1';

export const sharingReady = () => Boolean(process.env.MONGODB_URI?.trim()) || !process.env.VERCEL;

export function apiKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) throw new ApiError(503, 'The server has no SARVAM_API_KEY. Add it to .env and restart.');
  return key;
}