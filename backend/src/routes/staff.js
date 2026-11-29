import { Router } from 'express';
import { privateResponse } from '../middleware/http.js';
import { requireOrganizer, requireStaff } from '../middleware/staff.js';
import { attendeeCsv } from '../domain/attendee-csv.js';
import { checkInCount, createEvent, dashboardEvents, getManagedEvent, listManagedEvents, listStaffEvents, updateEvent, updateEventStatus } from '../services/events.js';
import { cancelRegistration, checkIn, listAttendees, promoteNext, undoCheckIn } from '../services/registrations.js';

export function staffRoutes(db, auth) {
  const router = Router();
  router.use(privateResponse, requireStaff(auth, db));
  router.get('/me', (req, res) => res.json(req.staff));
  router.get('/events', async (_req, res) => res.json({ events: await listStaffEvents(db) }));
  router.get('/dashboard', requireOrganizer, async (_req, res) => res.json({ events: await dashboardEvents(db) }));
  router.get('/events/:eventId/check-in-count', async (req, res) => res.json(await checkInCount(db, req.params.eventId)));
  router.get('/manage/events', requireOrganizer, async (_req, res) => res.json({ events: await listManagedEvents(db) }));
  router.get('/manage/events/:eventId', requireOrganizer, async (req, res) => res.json(await getManagedEvent(db, req.params.eventId)));
  router.post('/manage/events', requireOrganizer, async (req, res) => res.status(201).json(await createEvent(db, req.body, req.staff.uid)));
  router.put('/manage/events/:eventId', requireOrganizer, async (req, res) => res.json(await updateEvent(db, req.params.eventId, req.body)));
  router.post('/manage/events/:eventId/status', requireOrganizer, async (req, res) => res.json(await updateEventStatus(db, req.params.eventId, req.body?.status)));
  router.get('/events/:eventId/attendees', requireOrganizer, async (req, res) => {
    res.json(await listAttendees(db, req.params.eventId));
  });
  router.get('/events/:eventId/attendees.csv', requireOrganizer, async (req, res) => {
    const { filename, content } = attendeeCsv(await listAttendees(db, req.params.eventId));
    res.attachment(filename).type('text/csv').send(content);
  });
  router.post('/events/:eventId/check-in', async (req, res) => {
    res.json(await checkIn(db, req.params.eventId, req.body?.ticketCode, req.staff.uid));
  });
  router.post('/events/:eventId/registrations/:ticketCode/cancel', requireOrganizer, async (req, res) => {
    res.json(await cancelRegistration(db, req.params.ticketCode, { eventId: req.params.eventId, staffUid: req.staff.uid }));
  });
  router.post('/events/:eventId/waitlist/promote', requireOrganizer, async (req, res) => {
    res.json(await promoteNext(db, req.params.eventId, req.body?.expectedTicketCode, req.staff.uid));
  });
  router.post('/events/:eventId/undo-check-in', async (req, res) => {
    res.json(await undoCheckIn(db, req.params.eventId, req.body, req.staff.uid));
  });
  return router;
}
