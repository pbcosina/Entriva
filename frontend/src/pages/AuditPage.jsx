import { useState } from 'react';
import { EmptyNotice, ErrorNotice, Field, LoadingNotice } from '../components/ui.jsx';
import { formatDateTime } from '../services/dates.js';
import { useStaffSession } from '../services/staffSession.jsx';
import { useResource } from '../services/useResource.js';

const labels = {
  event_created: 'Event created', event_edited: 'Event edited', event_published: 'Event published',
  event_closed: 'Event closed', registration_cancelled: 'Registration cancelled', waitlist_promoted: 'Waitlist promoted',
  checked_in: 'Checked in', check_in_undone: 'Check-in undone', staff_created: 'Staff account created',
  staff_permissions_changed: 'Staff access changed',
};

export function AuditPage() {
  const { user } = useStaffSession();
  const audit = useResource('/staff/audit', user);
  const events = useResource('/staff/manage/events', user);
  const [action, setAction] = useState('');
  const [eventId, setEventId] = useState('');
  const entries = audit.data?.entries || [];
  const matching = entries.filter((entry) => (!action || entry.action === action) && (!eventId || entry.eventId === eventId));
  const titles = new Map((events.data?.events || []).map((event) => [event.id, event.title]));
  const eventIds = [...new Set(entries.map((entry) => entry.eventId).filter(Boolean))];

  return (
    <section className="container-shell page-section">
      <h1>Audit log</h1>
      <p className="page-intro">Review the latest 100 actions. Times are shown in Cebu time.</p>
      {audit.loading && <LoadingNotice>Loading audit records…</LoadingNotice>}
      {audit.error && <ErrorNotice retry={audit.retry}>{audit.error.message}</ErrorNotice>}
      {audit.data && (
        <>
          <div className="mt-5 grid max-w-2xl gap-3 sm:grid-cols-2">
            <Field id="audit-action" label="Action">
              {(control) => <select {...control} value={action} onChange={(e) => setAction(e.target.value)}>
                <option value="">All actions</option>
                {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>}
            </Field>
            <Field id="audit-event" label="Event">
              {(control) => <select {...control} value={eventId} onChange={(e) => setEventId(e.target.value)}>
                <option value="">All events</option>
                {eventIds.map((id) => <option key={id} value={id}>{titles.get(id) || id}</option>)}
              </select>}
            </Field>
          </div>
          {matching.length ? (
            <ol className="panel mt-5 divide-y divide-line">
              {matching.map((entry) => (
                <li key={entry.id} className="grid gap-2 py-3 sm:grid-cols-[1fr_2fr]">
                  <div>
                    <p className="font-semibold">{labels[entry.action] || entry.action}</p>
                    <time dateTime={entry.createdAt} className="text-sm text-muted">{formatDateTime(entry.createdAt)}</time>
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                    {entry.eventId && <><dt>Event</dt><dd className="wrap-anywhere text-muted">{titles.get(entry.eventId) || entry.eventId}</dd></>}
                    <dt>Actor</dt><dd className="wrap-anywhere text-muted">{entry.actorRole === 'organizer' ? 'Organizer' : entry.actorRole === 'door_staff' ? 'Door staff' : 'Attendee'} · {entry.actorId}</dd>
                    <dt>Target</dt><dd className="wrap-anywhere text-muted">{entry.targetId}</dd>
                  </dl>
                </li>
              ))}
            </ol>
          ) : <EmptyNotice title={entries.length ? 'No matching actions' : 'No audit activity yet'}>
            {entries.length ? 'Try a different action or event.' : 'New activity will appear here.'}
          </EmptyNotice>}
        </>
      )}
    </section>
  );
}
