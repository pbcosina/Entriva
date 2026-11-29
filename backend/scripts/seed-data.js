import { Timestamp } from 'firebase-admin/firestore';
import { manilaEventInstant } from '../src/domain/manila-time.js';
import { createTicketCode } from '../src/domain/registration-keys.js';

export const seedTag = 'entriva-demo-v1';

export const demoStaff = [
  { username: 'organizer', name: 'Demo Organizer', role: 'organizer', passwordVariable: 'SEED_ORGANIZER_PASSWORD' },
  { username: 'door', name: 'Demo Door Staff', role: 'door_staff', passwordVariable: 'SEED_DOOR_PASSWORD' },
].map((staff) => ({
  ...staff,
  uid: `${seedTag}-${staff.username}`,
  email: `${staff.username}@entriva.example`,
}));

export function makeSeedEvents(day) {
  const definitions = [
    {
      slug: 'cebu-dev-meetup',
      title: 'Cebu Dev Meetup 2026',
      description: 'Meet Cebu developers, hear short talks about building for the web, and swap ideas with the local tech community.',
      venue: 'Ayala Center Cebu, Function Room 2',
      capacity: 30,
      time: '18:00',
      end: '23:59',
      filledSpots: 0,
    },
    {
      slug: 'web-accessibility-lab',
      title: 'Cebu Web Accessibility Lab',
      description: 'A hands-on session on keyboard navigation, accessible forms, and testing web pages with screen readers.',
      venue: 'Cebu IT Park, Workshop Room',
      capacity: 3,
      time: '17:00',
      end: '23:59',
      filledSpots: 3,
    },
  ];

  return definitions.map(({ slug, time, end, filledSpots, ...details }) => {
    const id = `${seedTag}-${slug}-${day}`;
    const now = Timestamp.now();
    const event = {
      id,
      ...details,
      startsAt: Timestamp.fromDate(manilaEventInstant(day, time)),
      endsAt: Timestamp.fromMillis(manilaEventInstant(day, end).getTime() + 59_999),
      status: 'published',
      registeredCount: filledSpots,
      checkedInCount: 0,
      waitlistedCount: 0,
      cancelledCount: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: demoStaff[0].uid,
      seedTag,
    };
    const registrations = Array.from({ length: filledSpots }, (_, index) => {
      const ticketCode = createTicketCode();
      return {
        id: ticketCode,
        eventId: id,
        fullName: `Entriva Demo Attendee ${index + 1}`,
        email: `demo.attendee${index + 1}@entriva.example`,
        mobile: `0900000000${index + 1}`,
        ticketCode,
        status: 'confirmed',
        registeredAt: now,
        checkedInAt: null,
        checkedInBy: null,
        seedTag,
      };
    });
    return { event, registrations };
  });
}
