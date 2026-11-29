import { Timestamp } from 'firebase-admin/firestore';
import { manilaEventInstant } from '../src/domain/manila-time.js';
import { createTicketCode } from '../src/domain/registration-keys.js';

export const seedTag = 'entriva-demo-v1';
const names = [
  'Lily Villacorta', 'Justin Mabanta', 'Simon De Vera', 'Patrick Soliven',
  'Cristienne Lacuesta', 'Jehryn Montemayor', 'Zilfa Marasigan', 'Edz Cabangon',
];

export function legacyDemoName(row) {
  if (row.seedTag !== seedTag) return null;
  const match = /^Entriva Demo Attendee ([1-3])$/.exec(row.fullName);
  if (!match) return null;
  const [, number] = match;
  if (row.email !== 'demo.attendee' + number + '@entriva.example' || row.mobile !== '0900000000' + number) return null;
  if (/^entriva-demo-v1-cebu-cosplay-social-\d{4}-\d{2}-\d{2}$/.test(row.eventId)) return names[Number(number) - 1];
  if (/^entriva-demo-v1-web-accessibility-lab-\d{4}-\d{2}-\d{2}$/.test(row.eventId)) return names[Number(number) + 2];
  return null;
}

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
      people: [],
    },
    {
      slug: 'cebu-cosplay-social',
      title: 'Cebu Cosplay Social 2026',
      description: 'Meet fellow cosplay makers, trade tips on costumes and props, and join a group photo in character.',
      venue: 'SM Seaside City Cebu, Community Hall',
      capacity: 3,
      time: '17:00',
      end: '23:59',
      people: [0, 1, 2],
    },
    {
      slug: 'cebu-checkin-practice',
      title: 'Cebu Check-in Practice',
      description: 'A two-seat demo session for practicing waitlists, cancellations, promotions, and check-in.',
      venue: 'Cebu IT Park, Workshop Room',
      capacity: 2,
      time: '00:00',
      end: '23:59',
      people: [3, 4, 5, 6, 7],
    },
  ];

  return definitions.map(({ slug, time, end, people, ...details }) => {
    const id = `${seedTag}-${slug}-${day}`;
    const now = Timestamp.now();
    const confirmed = Math.min(people.length, details.capacity);
    const waiting = people.length - confirmed;
    const event = {
      id,
      ...details,
      startsAt: Timestamp.fromDate(manilaEventInstant(day, time)),
      endsAt: Timestamp.fromMillis(manilaEventInstant(day, end).getTime() + 59_999),
      status: 'published',
      registeredCount: confirmed,
      checkedInCount: 0,
      waitlistedCount: waiting,
      lastWaitlistSequence: waiting,
      cancelledCount: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: demoStaff[0].uid,
      seedTag,
    };
    const registrations = people.map((person, index) => {
      const ticketCode = createTicketCode();
      const sequence = index >= confirmed ? index - confirmed + 1 : null;
      return {
        id: ticketCode,
        eventId: id,
        fullName: names[person],
        email: names[person].toLowerCase().replaceAll(' ', '.') + '.' + day + '@entriva.example',
        mobile: '09' + day.slice(2).replaceAll('-', '') + String(person + 1).padStart(3, '0'),
        ticketCode,
        status: sequence ? 'waitlisted' : 'confirmed',
        ...(sequence ? { waitlistSequence: sequence } : {}),
        registeredAt: now,
        checkedInAt: null,
        checkedInBy: null,
        seedTag,
      };
    });
    return { event, registrations };
  });
}
