import { Router } from 'express';
import { privateResponse } from '../middleware/http.js';
import { getPublicEvent, listPublicEvents } from '../services/events.js';
import { cancelOwnTicket, findTicket, register } from '../services/registrations.js';

export function publicRoutes(db, limitTicketRequests, notify) {
  const router = Router();
  router.get('/events', async (_req, res) => res.json({ events: await listPublicEvents(db) }));
  router.get('/events/:eventId', async (req, res) => res.json(await getPublicEvent(db, req.params.eventId)));
  router.post('/events/:eventId/registrations', privateResponse, async (req, res) => {
    res.status(201).json(await register(db, req.params.eventId, req.body, { notify }));
  });
  router.post('/tickets/lookup', privateResponse, limitTicketRequests, async (req, res) => res.json(await findTicket(db, req.body)));
  router.post('/events/:eventId/waitlist', privateResponse, async (req, res) => res.status(201).json(await register(db, req.params.eventId, req.body, { waiting: true })));
  router.post('/tickets/cancel', privateResponse, limitTicketRequests, async (req, res) => res.json(await cancelOwnTicket(db, req.body)));
  return router;
}
