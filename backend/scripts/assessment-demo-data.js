import { Timestamp } from 'firebase-admin/firestore';
import { parseEvent } from '../src/domain/event-input.js';
import { manilaEventInstant } from '../src/domain/manila-time.js';
import { createTicketCode } from '../src/domain/registration-keys.js';
import { parseRegistration } from '../src/domain/validation.js';

export const seedTag = 'entriva-assessment-dec-2026-v1';

const definitions = [
  ['cebu-startup-mixer', 'Cebu Startup Mixer', '03', '18:00', '21:00', 'The Company Cebu, IT Park', 40, 15, 0, 3,
    'An evening networking session for aspiring entrepreneurs, startup founders, and young professionals to exchange ideas and build meaningful connections.'],
  ['brew-and-build', 'Brew & Build', '03', '18:00', '22:00', 'Crossroads, Banilad', 20, 20, 5, 2,
    'A casual community meetup where developers and technology enthusiasts collaborate on side projects, share ideas, and enjoy coffee.'],
  ['creative-exchange', 'The Creative Exchange', '04', '10:00', '16:00', 'Ayala Center Cebu, Function Room 1', 50, 18, 0, 2,
    'A collaborative gathering for graphic designers, photographers, illustrators, and creative professionals featuring workshops and portfolio-sharing sessions.'],
  ['ctrl-create', 'Ctrl + Create', '04', '09:00', '17:00', 'University of Cebu, Banilad Campus', 60, 60, 8, 3,
    'A hands-on technology and design event featuring frontend development, creative coding, UI/UX design, and collaborative project-building activities.'],
  ['paws-in-the-park', 'Paws in the Park', '06', '15:00', '18:00', 'Cebu Business Park', 80, 46, 0, 4,
    'A pet-friendly community gathering featuring responsible pet ownership discussions, social activities, and opportunities to meet fellow animal lovers.'],
  ['frames-of-cebu', 'Frames of Cebu', '08', '14:00', '17:00', 'The Greenery, Mabolo', 35, 19, 0, 1,
    "A photography workshop exploring composition, street photography, visual storytelling, and Cebu's urban culture."],
  ['local-makers-market', 'The Local Makers Market', '12', '10:00', '20:00', 'SM Seaside City Cebu', 150, 87, 0, 6,
    'A community marketplace celebrating Cebuano artisans, independent businesses, handmade products, and sustainable local craftsmanship.'],
  ['pages-and-pastries', 'Pages & Pastries', '15', '14:00', '17:00', 'Crossroads, Banilad', 15, 15, 4, 1,
    'An intimate gathering for book lovers featuring casual literary discussions, reading recommendations, and pastries.'],
  ['cebu-year-end-connect', 'Cebu Year-End Connect', '18', '17:00', '21:00', 'Waterfront Cebu City Hotel', 100, 0, 0, 0,
    'A year-end networking event bringing together students, professionals, entrepreneurs, and community leaders to celebrate achievements and build new connections.', 'draft'],
  ['december-unplugged', 'December Unplugged', '20', '16:00', '20:00', 'Ayala Malls Central Bloc', 75, 0, 0, 0,
    "A relaxed evening celebrating local acoustic music, independent performers, and Cebu's creative community."],
];

const exampleNames = [
  'Gabrielle Mendoza', 'Sofia Villanueva', 'Miguel Navarro', 'Andrea Sarmiento', 'Rafael Lim', 'Isabella Tan',
  'Adrian Velasco', 'Nicole Caballero', 'Joaquin Reyes', 'Katrina Salazar', 'Ethan Chua', 'Bianca Abellana',
  'Lucas Fernandez', 'Chloe Dela Cruz', 'Nathaniel Uy', 'Alyssa Mercado', 'Paolo Escario', 'Jasmine Flores',
  'Sebastian Go', 'Danielle Alvarado', 'Enzo Rosales', 'Mikaela Chan', 'Matthew Gonzales', 'Samantha Yap',
  'Alessandra Bautista', 'Christian Sison', 'Beatrice Manalo', 'Dominic Villareal', 'Camille Soriano',
  'Lorenzo Castillo', 'Francesca Aquino', 'Elijah Ramos',
];
const givenNames = [
  'Amihan', 'Luis Miguel', 'Maria Ysabel', 'Nico', 'Mara', 'Carlo Jose', 'Rina', 'Emman', 'Maika', 'Iñigo',
  'Jessa Mae', 'Anton', 'Ana Patricia', 'Crisanto', 'Samira', 'Leandro', 'Mayumi', 'Aljon', 'Kaira', 'Benjamin',
  'Trisha', 'Mark Angelo', 'Katrina Mae', 'Santino', 'Angelica', 'Joshua', 'Kyra', 'Diego', 'Hannah', 'Ramon Carlo',
  'Lianne', 'Marco Luis', 'Micaela', 'Cedric', 'Yvette', 'Datu', 'Aira', 'Vincent', 'Clarisse', 'Noel', 'Thea',
];
const surnames = [
  'Abad', 'Alburo', 'Alforque', 'Andaya', 'Aranas', 'Arcenas', 'Avenido', 'Bacalso', 'Bacani', 'Baluyot',
  'Baricuatro', 'Borromeo', 'Briones', 'Cabrera', 'Cañete', 'Capili', 'Castañeda', 'Centeno', 'Cifra',
  'Co', 'Cuenco', 'Daclan', 'De Guzman', 'De Vera', 'Del Mundo', 'Dizon', 'Durano', 'Echavez', 'Empleo',
  'Enriquez', 'Gador', 'Garcia', 'Gatchalian', 'Hernandez', 'Javier', 'Labrador', 'Lagdameo', 'Lao',
  'Ligan', 'Lozada', 'Lucero', 'Magbanua', 'Magno', 'Manrique', 'Matugas', 'Miranda', 'Montero',
  'Montesclaros', 'Neri', 'Ocampo', 'Ong', 'Ordona', 'Padernal', 'Panganiban', 'Patalinghug', 'Quimpo',
  'Quisumbing', 'Recto', 'Roa', 'San Juan', 'Santos', 'Tabada', 'Tiu', 'Tolentino', 'Zamora', 'Zulueta',
];

function attendee(index) {
  const fullName = exampleNames[index] ?? `${givenNames[index % givenNames.length]} ${surnames[(index * 17) % surnames.length]}`;
  const emailName = fullName.normalize('NFD').replace(/\p{Mark}/gu, '').toLowerCase().replaceAll(' ', '.');
  const { values, fields } = parseRegistration({
    fullName, email: `${emailName}@example.com`, mobile: '09000' + String(index + 1).padStart(6, '0'),
  });
  if (Object.keys(fields).length) throw new Error('A demo attendee failed Entriva validation.');
  return values;
}

export function makeAssessmentDemo(now = Timestamp.now()) {
  const uniqueEmails = new Set();
  const uniqueCodes = new Set();
  const latest = Math.min(now.toMillis(), manilaEventInstant('2026-12-03', '16:00').getTime());
  return definitions.map(([slug, title, day, startTime, endTime, venue, capacity, confirmed, waiting, cancelled, description, status = 'published'], eventIndex) => {
    const date = `2026-12-${day}`;
    const id = `${seedTag}-${slug}`;
    const details = parseEvent({
      title: `${title} (Demo)`, description: `Fictional demonstration event for Entriva's internship assessment. ${description}`,
      venue, date, startTime, endTime, capacity, status,
    });
    if (confirmed > capacity || (waiting > 0 && confirmed !== capacity) || (status === 'draft' && confirmed + waiting + cancelled > 0)) {
      throw new Error('An event fixture has inconsistent capacity or status.');
    }
    // Each event has a distinct rolling registration period. Cancellations precede the queue.
    const firstRegistration = latest - (7 * 24 + eventIndex * 3) * 60 * 60 * 1000;
    const registrations = Array.from({ length: cancelled + confirmed + waiting }, (_, row) => {
      const person = attendee(uniqueEmails.size);
      if (uniqueEmails.has(person.email)) throw new Error('Demo attendee email collision.');
      uniqueEmails.add(person.email);
      let ticketCode;
      do { ticketCode = createTicketCode(); } while (uniqueCodes.has(ticketCode));
      uniqueCodes.add(ticketCode);
      const isCancelled = row < cancelled;
      const sequence = row - cancelled - confirmed + 1;
      const registeredAt = Timestamp.fromMillis(firstRegistration + (row * 95 + (row * 47 + eventIndex * 13) % 60) * 60_000);
      return {
        id: ticketCode, ticketCode, eventId: id, ...person, seedTag, registeredAt,
        status: isCancelled ? 'cancelled' : sequence > 0 ? 'waitlisted' : 'confirmed',
        checkedInAt: null, checkedInBy: null,
        ...(isCancelled && { cancelledAt: Timestamp.fromMillis(registeredAt.toMillis() + 65 * 60_000), cancelledBy: null }),
        ...(sequence > 0 && { waitlistSequence: sequence }),
      };
    });
    return {
      date,
      event: {
        id, ...details, seedTag, registeredCount: confirmed, checkedInCount: 0, waitlistedCount: waiting,
        lastWaitlistSequence: waiting, cancelledCount: cancelled, createdAt: Timestamp.fromMillis(firstRegistration - 3_600_000),
        updatedAt: now, createdBy: null,
      },
      registrations,
    };
  });
}
