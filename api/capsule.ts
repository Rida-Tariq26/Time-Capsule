import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCapsuleRequest } from '../server/capsuleHandler.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  await handleCapsuleRequest(req, res, { allowDevPreview1: false });
}
