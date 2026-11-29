import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
export const localConfig = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {};

export const port = Number(localConfig.PORT || process.env.PORT || 5000);

export const frontendOrigins = (localConfig.FRONTEND_URL || process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => new URL(origin.trim()).origin);
