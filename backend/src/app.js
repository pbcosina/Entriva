import cors from 'cors';
import express from 'express';
import { frontendOrigins, integerSetting } from './config/env.js';
import { handleError } from './middleware/http.js';
import { publicRoutes } from './routes/public.js';
import { staffRoutes } from './routes/staff.js';
import { createRateLimits } from './middleware/rate-limits.js';
import { createTicketMailer } from './services/ticket-email.js';

export function createApp(firebase, options = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', integerSetting('TRUST_PROXY_HOPS', 0, 0, 5));
  app.use(cors({ origin: frontendOrigins, exposedHeaders: ['Content-Disposition', 'Retry-After', 'RateLimit', 'RateLimit-Policy'] }));
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  if (firebase) {
    const limits = createRateLimits(options.limits);
    const notify = options.notify === undefined ? createTicketMailer() : options.notify;
    app.use('/api/staff', staffRoutes(firebase.db, firebase.auth, limits.checkIn, notify));
    app.use('/api', publicRoutes(firebase.db, limits.ticket, notify));
  }
  app.use((_req, res) => res.status(404).json({ message: 'Route not found' }));
  app.use(handleError);

  return app;
}
