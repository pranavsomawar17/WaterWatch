import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { verifySignedFilePath } from '../utils/crypto.js';

export const filesRouter = Router();

const ALLOWED_FOLDERS = new Set(['sources', 'issues', 'repairs', 'inspections']);

filesRouter.get('/:folder/:filename', (req, res) => {
  const folder = String(req.params.folder);
  const filename = String(req.params.filename);
  const exp = String(req.query.exp || '');
  const sig = String(req.query.sig || '');

  if (
    !ALLOWED_FOLDERS.has(folder) ||
    !/^[a-zA-Z0-9._-]+$/.test(filename) ||
    filename.includes('..')
  ) {
    res.status(400).json({ error: 'Invalid file path' });
    return;
  }

  const relPath = `${folder}/${filename}`;
  if (!verifySignedFilePath(relPath, exp, sig)) {
    res.status(403).json({ error: 'Unauthorized or expired file link' });
    return;
  }

  const absPath = path.resolve(env.uploadDir, folder, filename);
  if (!absPath.startsWith(path.resolve(env.uploadDir)) || !fs.existsSync(absPath)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }

  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(absPath);
});
