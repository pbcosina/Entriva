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
  const hosted = process.env.VERCEL === '1';
  const clientConfig = !hosted && local.VITE_FIREBASE_PROJECT_ID ? local : env;
  const firebaseKeys = ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'APP_ID'].map((key) => 'VITE_FIREBASE_' + key);
  if (hosted) {
    const api = URL.canParse(clientConfig.VITE_API_URL) && new URL(clientConfig.VITE_API_URL);
    if (!api || api.protocol !== 'https:' || api.username || api.password || api.pathname !== '/' || api.search || api.hash) {
      throw new Error('VITE_API_URL must be the Render HTTPS API origin.');
    }
    if (firebaseKeys.some((key) => !clientConfig[key])) throw new Error('Set the public Firebase web app configuration on Vercel.');
  }
  const clientKeys = ['VITE_API_URL', ...firebaseKeys];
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
