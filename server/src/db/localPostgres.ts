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
    socket.setTimeout(500);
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

function canBindPort(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.listen(port, '127.0.0.1', () => {
      srv.close(() => resolve(true));
    });
  });
}

async function pickAvailablePort(preferredPort: number): Promise<number> {
  const candidates = [preferredPort, 55432, 55433, 55434, 5433, 5434];
  for (const p of candidates) {
    if (await canBindPort(p)) return p;
  }
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 55432;
      srv.close(() => resolve(port));
    });
  });
}

async function ensureDatabaseExists(connectionUrl: string, dbName = 'waterwatch'): Promise<void> {
  const adminUrl = new URL(connectionUrl);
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

  if (await isPortOpen(env.embeddedPgPort)) {
    return;
  }

  const activePort = await pickAvailablePort(env.embeddedPgPort);
  if (activePort !== env.embeddedPgPort) {
    console.warn(
      `[db] Port ${env.embeddedPgPort} unavailable; starting embedded PostgreSQL on port ${activePort}`
    );
  }

  const url = new URL(env.databaseUrl);
  url.port = String(activePort);
  const resolvedUrl = url.toString();
  env.databaseUrl = resolvedUrl;
  env.embeddedPgPort = activePort;
  process.env.DATABASE_URL = resolvedUrl;

  fs.mkdirSync(env.embeddedPgDir, { recursive: true });
  const pgVersionFile = path.join(env.embeddedPgDir, 'PG_VERSION');
  const isInitialized = fs.existsSync(pgVersionFile);

  pgInstance = new EmbeddedPostgres({
    databaseDir: env.embeddedPgDir,
    user: 'postgres',
    password: 'postgres',
    port: activePort,
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
  });

  if (!isInitialized) {
    await pgInstance.initialise();
  }
  await pgInstance.start();
  await ensureDatabaseExists(resolvedUrl, 'waterwatch');
  console.log(
    `[db] Embedded PostgreSQL active on 127.0.0.1:${activePort} (dir: ${env.embeddedPgDir})`
  );
}

export async function stopEmbeddedPostgres(): Promise<void> {
  if (pgInstance) {
    await pgInstance.stop();
    pgInstance = null;
  }
}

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
