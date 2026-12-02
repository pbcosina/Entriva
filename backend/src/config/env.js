import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
export const localConfig = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {};
export const setting = (key) => localConfig[key] || process.env[key];

export const port = Number(localConfig.PORT || process.env.PORT || 5000);

const production = setting('NODE_ENV') === 'production';
const origins = setting('FRONTEND_URL');
if (production && !origins) throw new Error('Set FRONTEND_URL to the allowed HTTPS frontend origins.');
export const frontendOrigins = (origins || 'http://localhost:5173').split(',').map((origin) => {
  const url = new URL(origin.trim());
  if ((production && url.protocol !== 'https:') || !['http:', 'https:'].includes(url.protocol) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('FRONTEND_URL must contain full frontend origins without paths.');
  }
  return url.origin;
});

export function integerSetting(key, fallback, minimum = 1, maximum = 2_147_483_647) {
  const value = setting(key);
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error('Invalid integer setting: ' + key);
  }
  return parsed;
}
