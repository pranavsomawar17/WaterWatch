import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { env } from '../config/env.js';
import { signFilePath } from './crypto.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function createUploader(subfolder: 'sources' | 'issues' | 'repairs' | 'inspections') {
  const destDir = path.join(env.uploadDir, subfolder);
  fs.mkdirSync(destDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(destDir, { recursive: true });
      cb(null, destDir);
    },
    filename: (_req, file, cb) => {
      const ext = MIME_TO_EXT[file.mimetype] || '.bin';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  });

  return multer({
    storage,
    limits: {
      fileSize: env.maxUploadBytes,
      files: 5,
    },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
        cb(new Error('Only JPEG, PNG, and WEBP image files are allowed.'));
        return;
      }
      cb(null, true);
    },
  });
}

export function validateMagicBytes(filePath: string, mimetype: string): boolean {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    fs.readSync(fd, buf, 0, 12, 0);
    fs.closeSync(fd);

    if (mimetype === 'image/jpeg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mimetype === 'image/png') {
      return (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47
      );
    }
    if (mimetype === 'image/webp') {
      return (
        buf.toString('ascii', 0, 4) === 'RIFF' &&
        buf.toString('ascii', 8, 12) === 'WEBP'
      );
    }
    return false;
  } catch {
    return false;
  }
}

export function verifyAndCleanupUploadedFiles(
  files: Express.Multer.File[] | undefined,
  subfolder: 'sources' | 'issues' | 'repairs' | 'inspections'
): Array<{
  relPath: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}> {
  if (!files || files.length === 0) return [];
  const valid: Array<{
    relPath: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  }> = [];

  for (const file of files) {
    if (!validateMagicBytes(file.path, file.mimetype)) {
      try {
        fs.unlinkSync(file.path);
      } catch {
        // ignore cleanup errors
      }
      throw new Error(`Invalid or corrupted image file: ${file.originalname}`);
    }
    valid.push({
      relPath: `${subfolder}/${file.filename}`,
      originalName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
    });
  }
  return valid;
}

export function toSignedUrl(relPath: string): string {
  return signFilePath(relPath, 7200);
}
