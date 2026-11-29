import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EventPicker } from '../components/staff.jsx';
import { EmptyNotice, ErrorNotice, Field, LoadingNotice } from '../components/ui.jsx';
import { formatDateTime } from '../services/dates.js';
import { useStaffSession } from '../services/staffSession.jsx';
import { useResource } from '../services/useResource.js';

const statusLabels = { confirmed: 'Confirmed', checked_in: 'Checked in', cancelled: 'Cancelled', waitlisted: 'Waitlisted' };

function AttendeeTable({ data }) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const matches = data.attendees.filter(({ fullName, ticketCode }) =>
    fullName.toLowerCase().includes(query) || ticketCode.toLowerCase().includes(query));

  return (
    <div className="mt-6">
      <dl className="summary-strip">
        <div><dt>Registered / Capacity</dt><dd>{data.registered} / {data.capacity}</dd></div>
        <div><dt>Checked in / Registered</dt><dd>{data.checkedIn} / {data.registered}</dd></div>
      </dl>
      {data.attendees.length > 0 && (
        <div className="mt-5 max-w-sm">
          <Field id="attendee-search" label="Search attendees" hint="Search by name or ticket code.">
            {(control) => <input {...control} type="search" value={search} onChange={(event) => setSearch(event.target.value)} />}
          </Field>
        </div>
      )}
      {!matches.length ? (
        <EmptyNotice title={query ? 'No matching attendees' : 'No registrations yet'}>
          {query ? 'Try another name or ticket code.' : 'New registrations for this event will appear here.'}
        </EmptyNotice>
      ) : (
        <div className="table-scroll mt-5" tabIndex={0} role="region" aria-label="Event attendees">
          <table className="data-table attendees-table">
            <caption className="sr-only">Attendees for {data.event.title}. Times are in Cebu time.</caption>
            <thead>
              <tr>{['Full name', 'Email', 'Mobile number', 'Ticket code', 'Registered at', 'Check-in status'].map((name) => (
                <th key={name} scope="col">{name}</th>
              ))}</tr>
            </thead>
            <tbody>
              {matches.map((row) => (
                <tr key={row.ticketCode}>
                  <th scope="row" className="font-medium">{row.fullName}</th>
                  <td>{row.email}</td><td>{row.mobile}</td><td><code>{row.ticketCode}</code></td>
                  <td>{formatDateTime(row.registeredAt)}</td>
                  <td><span className={'badge ' + (row.status === 'checked_in' ? 'badge-open' : 'badge-ended')}>{statusLabels[row.status] || 'Unknown'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AttendeesPage() {
  const { user } = useStaffSession();
  const events = useResource('/staff/events', user);
  const [params, setParams] = useSearchParams();
  const eventId = params.get('event') || '';
  const selected = events.data?.events.some(({ id }) => id === eventId) ? eventId : '';
  const attendees = useResource(selected ? '/staff/events/' + encodeURIComponent(selected) + '/attendees' : null, user);

  return (
    <section className="container-shell page-section">
      <h1>Attendees</h1>
      <p className="page-intro">Review registrations and check-in status for an event. Times are shown in Cebu time.</p>
      <div className="mt-5 max-w-lg">
        <EventPicker state={events} eventId={selected} onSelect={(id) => setParams(id ? { event: id } : {}, { replace: true })} />
      </div>
      {attendees.loading && <LoadingNotice>Loading attendees…</LoadingNotice>}
      {attendees.error && <ErrorNotice retry={attendees.retry}>{attendees.error.message}</ErrorNotice>}
      {attendees.data && <AttendeeTable key={selected} data={attendees.data} />}
    </section>
  );
}
