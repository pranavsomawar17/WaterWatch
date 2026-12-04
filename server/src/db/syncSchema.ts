import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startEmbeddedPostgresIfNeeded, stopEmbeddedPostgres } from './localPostgres.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');

async function main() {
  await startEmbeddedPostgresIfNeeded();
  try {
    execSync('npx prisma db push', {
      cwd: serverRoot,
      stdio: 'inherit',
      env: process.env,
    });
  } finally {
    await stopEmbeddedPostgres();
  }
}

main().catch((err) => {
  console.error('[db:sync] Failed:', err);
  process.exit(1);
});
