import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function signFilePath(relPath: string, expiresInSeconds = 3600): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const payload = `${relPath}:${exp}`;
  const sig = crypto
    .createHmac('sha256', env.fileSigningSecret)
    .update(payload)
    .digest('hex');
  return `/api/files/${relPath}?exp=${exp}&sig=${sig}`;
}

export function verifySignedFilePath(relPath: string, exp: string, sig: string): boolean {
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', env.fileSigningSecret)
    .update(`${relPath}:${expNum}`)
    .digest('hex');
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}
