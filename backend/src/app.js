import cors from 'cors';
import express from 'express';
import { frontendOrigins } from './config/env.js';
import { handleError } from './middleware/http.js';
import { publicRoutes } from './routes/public.js';
import { staffRoutes } from './routes/staff.js';

export function createApp(firebase) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: frontendOrigins, exposedHeaders: ['Content-Disposition'] }));
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  if (firebase) {
    app.use('/api/staff', staffRoutes(firebase.db, firebase.auth));
    app.use('/api', publicRoutes(firebase.db));
  }
  app.use((_req, res) => res.status(404).json({ message: 'Route not found' }));
  app.use(handleError);

  return app;
}
