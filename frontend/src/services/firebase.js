import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

export function staffAuth() {
  const app = getApps().find(({ name }) => name === 'entriva') || initializeApp({
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  }, 'entriva');
  return getAuth(app);
}
