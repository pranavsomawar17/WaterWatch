import EmbeddedPostgres from 'embedded-postgres';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';
import { env } from '../config/env.js';

let pgInstance: EmbeddedPostgres | null = null;

function isPortOpen(port: number, host = '127.0.0.1'): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function ensureDatabaseExists(dbName = 'waterwatch'): Promise<void> {
  const adminUrl = new URL(env.databaseUrl);
  adminUrl.pathname = '/postgres';
  adminUrl.search = '';
  const client = new Client({ connectionString: adminUrl.toString() });
  await client.connect();
  try {
    const res = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (res.rowCount === 0) {
      await client.query(`CREATE DATABASE "${dbName}"`);
    }
  } finally {
    await client.end();
  }
}

export async function startEmbeddedPostgresIfNeeded(): Promise<void> {
  if (!env.useEmbeddedPostgres) return;

  const alreadyRunning = await isPortOpen(env.embeddedPgPort);
  if (alreadyRunning) {
    return;
  }

  fs.mkdirSync(env.embeddedPgDir, { recursive: true });
  const pgVersionFile = path.join(env.embeddedPgDir, 'PG_VERSION');
  const isInitialized = fs.existsSync(pgVersionFile);

  pgInstance = new EmbeddedPostgres({
    databaseDir: env.embeddedPgDir,
    user: 'postgres',
    password: 'postgres',
    port: env.embeddedPgPort,
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
  });

  if (!isInitialized) {
    await pgInstance.initialise();
  }
  await pgInstance.start();
  await ensureDatabaseExists('waterwatch');
  console.log(`[db] Embedded PostgreSQL active on 127.0.0.1:${env.embeddedPgPort} (dir: ${env.embeddedPgDir})`);
}

export async function stopEmbeddedPostgres(): Promise<void> {
  if (pgInstance) {
    await pgInstance.stop();
    pgInstance = null;
  }
}

// Allow running standalone (`npm run db:local`) so Prisma CLI commands can connect
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]).endsWith('localPostgres.ts');

if (isDirectRun) {
  startEmbeddedPostgresIfNeeded()
    .then(() => {
      console.log('[db] Standalone embedded PostgreSQL running. Press Ctrl+C to stop.');
    })
    .catch((err) => {
      console.error('[db] Failed to start embedded PostgreSQL:', err);
      process.exit(1);
    });

  const shutdown = async () => {
    await stopEmbeddedPostgres();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
