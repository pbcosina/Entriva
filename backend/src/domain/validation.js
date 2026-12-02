import { normalizeEmail } from './registration-keys.js';

export function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function isEventId(value) {
  return typeof value === 'string' && /^[a-z0-9_-]{1,128}$/i.test(value);
}

export function isTicketCode(value) {
  return typeof value === 'string' && /^ENT-(?:[0-9A-F]{24}|[0-9A-F]{32})$/.test(value);
}

export function isEmail(value) {
  return value.length <= 254 && /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value);
}

export function parseRegistration(body) {
  const fullName = cleanText(body?.fullName);
  const email = normalizeEmail(cleanText(body?.email));
  const mobile = cleanText(body?.mobile);
  const fields = {};
  if (!fullName) fields.fullName = 'Enter your full name.';
  else if (fullName.length > 100) fields.fullName = 'Use 100 characters or fewer.';
  if (!email) fields.email = 'Enter your email address.';
  else if (!isEmail(email)) fields.email = 'Enter a valid email address.';
  if (!mobile) fields.mobile = 'Enter your mobile number.';
  else if (!/^09\d{9}$/.test(mobile)) fields.mobile = 'Use 11 digits starting with 09.';
  return { values: { fullName, email, mobile }, fields };
}
