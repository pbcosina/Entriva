import { Router } from 'express';
import { privateResponse } from '../middleware/http.js';
import { requireOrganizer, requireStaff } from '../middleware/staff.js';
import { listStaffEvents } from '../services/events.js';
import { checkIn, listAttendees } from '../services/registrations.js';

export function staffRoutes(db, auth) {
  const router = Router();
  router.use(privateResponse, requireStaff(auth, db));
  router.get('/me', (req, res) => res.json(req.staff));
  router.get('/events', async (_req, res) => res.json({ events: await listStaffEvents(db) }));
  router.get('/events/:eventId/attendees', requireOrganizer, async (req, res) => {
    res.json(await listAttendees(db, req.params.eventId));
  });
  router.post('/events/:eventId/check-in', async (req, res) => {
    res.json(await checkIn(db, req.params.eventId, req.body?.ticketCode, req.staff.uid));
  });
  return router;
}
