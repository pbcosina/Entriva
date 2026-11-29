import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['ENTRIVA_', 'VITE_']);
  const localFile = new URL('./.env.local', import.meta.url);
  const local = existsSync(localFile) ? parseEnv(readFileSync(localFile, 'utf8')) : {};
  // Prefer this worktree's public Firebase web config over unrelated shell variables.
  const clientConfig = local.VITE_FIREBASE_PROJECT_ID ? local : env;
  const clientKeys = ['VITE_API_URL', ...['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'APP_ID']
    .map((key) => 'VITE_FIREBASE_' + key)];
  const define = Object.fromEntries(clientKeys.map((key) => [
    'import.meta.env.' + key, JSON.stringify(clientConfig[key] || ''),
  ]));
  const target = local.ENTRIVA_DEV_API_TARGET || env.ENTRIVA_DEV_API_TARGET || 'http://127.0.0.1:5000';
  return {
    plugins: [react(), tailwindcss()],
    define,
    server: { proxy: { '/api': { target, changeOrigin: true } } },
  };
});
