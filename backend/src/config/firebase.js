import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { localConfig } from './env.js';

const backendDirectory = fileURLToPath(new URL('../../', import.meta.url));

export function connectFirebase() {
  // Keep the local project and its credential together, even in a shared shell.
  const config = localConfig.FIREBASE_PROJECT_ID ? localConfig : process.env;
  const projectId = config.FIREBASE_PROJECT_ID;
  const localKey = config.GOOGLE_APPLICATION_CREDENTIALS;
  const hostedKey = config.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('Clear Firebase emulator variables before starting Entriva.');
  }
  if (!projectId || (!localKey && !hostedKey)) {
    throw new Error('Set FIREBASE_PROJECT_ID and a Firebase Admin credential.');
  }

  // Relative paths are resolved from backend/, independent of the shell directory.
  const keyPath = localKey && (isAbsolute(localKey) ? localKey : resolve(backendDirectory, localKey));
  let serviceAccount;
  try {
    serviceAccount = JSON.parse(hostedKey || readFileSync(keyPath, 'utf8'));
  } catch {
    throw new Error('The Firebase Admin credential could not be loaded.');
  }
  if (serviceAccount?.project_id !== projectId) {
    throw new Error('The Firebase Admin credential belongs to a different project.');
  }

  const credential = cert(serviceAccount);
  const app = initializeApp({ projectId, credential });
  return { projectId, credential, db: getFirestore(app), auth: getAuth(app) };
}
