import { createHash, randomBytes } from 'node:crypto';

export function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

export function activeEmailId(email) {
  return createHash('sha256').update(normalizeEmail(email)).digest('hex');
}

export function createTicketCode() {
  return `ENT-${randomBytes(16).toString('hex').toUpperCase()}`;
}
