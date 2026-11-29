import cors from 'cors';
import express from 'express';
import { frontendOrigins } from './config/env.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: frontendOrigins }));
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use((_req, res) => res.status(404).json({ message: 'Route not found' }));

  return app;
}
