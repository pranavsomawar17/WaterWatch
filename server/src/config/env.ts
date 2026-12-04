import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function findProjectRoot(): string {
  let dir = __dirname;
  for (let i = 0; i < 6; i++) {
    if (
      fs.existsSync(path.join(dir, 'docker-compose.yml')) ||
      fs.existsSync(path.join(dir, '.env')) ||
      fs.existsSync(path.join(dir, '.env.example'))
    ) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(process.cwd());
}

const projectRoot = findProjectRoot();
const serverRoot = fs.existsSync(path.join(projectRoot, 'server'))
  ? path.join(projectRoot, 'server')
  : projectRoot;

dotenv.config({ path: path.join(projectRoot, '.env') });
dotenv.config({ path: path.join(serverRoot, '.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  appOrigin: process.env.APP_ORIGIN || 'http://localhost:5173',
  apiOrigin: process.env.API_ORIGIN || 'http://localhost:4000',
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/waterwatch?schema=public',
  useEmbeddedPostgres: process.env.USE_EMBEDDED_POSTGRES === 'true',
  embeddedPgPort: Number(process.env.EMBEDDED_PG_PORT || 5432),
  embeddedPgDir: path.resolve(
    projectRoot,
    process.env.EMBEDDED_PG_DIR || '.pgdata'
  ),
  jwtSecret:
    process.env.JWT_SECRET || 'waterwatch_dev_jwt_secret_change_in_production',
  fileSigningSecret:
    process.env.FILE_SIGNING_SECRET ||
    'waterwatch_dev_file_secret_change_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  uploadDir: path.resolve(serverRoot, process.env.UPLOAD_DIR || 'uploads'),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB || 5) * 1024 * 1024,
};

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = env.databaseUrl;
}
