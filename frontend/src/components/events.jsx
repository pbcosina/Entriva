import { CalendarDays, Clock3, MapPin, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { eventTime, formatDate } from '../services/dates.js';

const statusLabels = { open: 'Open', full: 'Full', ended: 'Ended', closed: 'Closed' };
const registrationLabels = {
  confirmed: ['badge-open', 'Confirmed'], checked_in: ['badge-open', 'Checked in'],
  waitlisted: ['badge-full', 'Waitlisted'], cancelled: ['badge-closed', 'Cancelled'],
};

export function RegistrationBadge({ status }) {
  const [tone, label] = registrationLabels[status] || ['badge-closed', 'Unknown'];
  return <span className={'badge ' + tone}>{label}</span>;
}

export function Availability({ value }) {
  return <span className={'badge badge-' + value}>{statusLabels[value]}</span>;
}

export function EventFacts({ event, showSpots = false }) {
  const rows = [
    [CalendarDays, 'Date', formatDate(event.startsAt)],
    [Clock3, 'Time', eventTime(event) + ' (Cebu time)'],
    [MapPin, 'Venue', event.venue],
  ];
  if (showSpots) rows.push([Users, 'Availability', event.availableSpots + ' of ' + event.capacity + ' spots left']);
  return (
    <dl className="event-facts">
      {rows.map(([Icon, label, value]) => (
        <div key={label}>
          <dt><Icon size={17} aria-hidden="true" /><span className="sr-only">{label}</span></dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function EventCard({ event }) {
  return (
    <article className="panel event-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-xl"><Link className="event-link" to={'/events/' + event.id}>{event.title}</Link></h2>
        <Availability value={event.availability} />
      </div>
      <EventFacts event={event} showSpots />
    </article>
  );
}
