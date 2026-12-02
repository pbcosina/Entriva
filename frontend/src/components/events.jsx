import { ArrowUpRight, CalendarDays, Clock3, MapPin, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { eventTime, formatDate } from '../services/dates.js';

const statusLabels = { open: 'Open', full: 'Full', ended: 'Ended', closed: 'Closed' };
const listDate = new Intl.DateTimeFormat('en-PH', { day: 'numeric', month: 'short', timeZone: 'Asia/Manila' });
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
  const parts = Object.fromEntries(listDate.formatToParts(new Date(event.startsAt)).map(({ type, value }) => [type, value]));
  return (
    <article className="event-card">
      <time className="event-date-block" dateTime={event.startsAt} aria-label={formatDate(event.startsAt)}>
        <span>{parts.month}</span><strong>{parts.day}</strong>
      </time>
      <div className="event-listing-copy">
        <h2><Link className="event-link" to={'/events/' + event.id}>{event.title}</Link></h2>
        <p><MapPin size={16} aria-hidden="true" /> {event.venue}</p>
      </div>
      <div className="event-listing-meta">
        <span>{eventTime(event)}</span>
        <small>{event.availableSpots} of {event.capacity} spots left</small>
      </div>
      <div className="event-listing-action">
        <Availability value={event.availability} />
        <ArrowUpRight size={22} aria-hidden="true" />
      </div>
    </article>
  );
}
