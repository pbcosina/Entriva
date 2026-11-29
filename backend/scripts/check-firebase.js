import { randomUUID } from 'node:crypto';
import { connectFirebase } from '../src/config/firebase.js';

let step = 'credential initialization';
try {
  if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('Emulator environment detected');
  }
  const { projectId, credential, db, auth } = connectFirebase();

  step = 'Firestore database metadata';
  const { access_token: token } = await credential.getAccessToken();
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)`;
  const metadata = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!metadata.ok) throw new Error('Firestore metadata unavailable', { cause: metadata.status });
  const { databaseEdition, type } = await metadata.json();
  console.log(`Firestore metadata: ${databaseEdition || 'STANDARD'} / ${type}.`);

  step = 'Firestore Admin create, read and cleanup';
  const nonce = randomUUID();
  const probe = db.collection('entriva_connection_probes').doc(nonce);
  const write = await probe.create({ nonce });
  try {
    if ((await probe.get()).get('nonce') !== nonce) throw new Error('Probe read did not match');
  } finally {
    await probe.delete({ lastUpdateTime: write.writeTime });
  }
  if ((await probe.get()).exists) throw new Error('Probe still exists');
  console.log('Firestore Admin create, read, and cleanup passed.');

  step = 'Firebase Admin Auth read';
  try {
    await auth.getUser('entriva-connection-probe');
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
  }
  console.log('Firebase Admin Auth read passed.');
} catch (error) {
  // Firebase and HTTP exception payloads can include sensitive request details.
  const code = error.cause?.code ?? error.cause ?? error.code;
  const suffix = /^[\w/-]+$/.test(String(code ?? '')) ? ` (${code})` : '';
  console.error(`Firebase verification failed at ${step}${suffix}.`);
  process.exit(1);
}
