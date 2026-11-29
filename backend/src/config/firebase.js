import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import './env.js';

const backendDirectory = fileURLToPath(new URL('../../', import.meta.url));

export function connectFirebase() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const localKey = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const hostedKey = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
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
