import { env } from './config/env.js';
import { createApp } from './app.js';
import {
  startEmbeddedPostgresIfNeeded,
  stopEmbeddedPostgres,
} from './db/localPostgres.js';
import { prisma } from './db/prisma.js';

async function bootstrap() {
  await startEmbeddedPostgresIfNeeded();
  await prisma.$connect();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[api] WaterWatch API listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    console.log('\n[api] Shutting down gracefully...');
    server.close(async () => {
      await prisma.$disconnect();
      await stopEmbeddedPostgres();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[api] Fatal startup error:', err);
  process.exit(1);
});
