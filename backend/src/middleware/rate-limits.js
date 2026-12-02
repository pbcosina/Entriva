import { rateLimit } from 'express-rate-limit';
import { integerSetting } from '../config/env.js';

export function createRateLimits(overrides = {}) {
  const handler = (req, res) => {
    const seconds = Number(res.getHeader('Retry-After')) || 1;
    return res.status(429).json({ message: 'Too many ticket requests. Try again in ' + seconds + ' seconds.' });
  };
  const options = { standardHeaders: 'draft-8', legacyHeaders: false, handler };
  return {
    ticket: rateLimit({
      ...options, identifier: 'ticket-verification',
      windowMs: overrides.ticketWindowMs ?? integerSetting('TICKET_LOOKUP_WINDOW_MS', 600_000),
      limit: overrides.ticketLimit ?? integerSetting('TICKET_LOOKUP_LIMIT', 40),
    }),
    checkIn: rateLimit({
      ...options, identifier: 'staff-check-in',
      windowMs: overrides.checkInWindowMs ?? integerSetting('CHECK_IN_WINDOW_MS', 60_000),
      limit: overrides.checkInLimit ?? integerSetting('CHECK_IN_LIMIT', 120),
      keyGenerator: (req) => req.staff.uid,
    }),
  };
}
