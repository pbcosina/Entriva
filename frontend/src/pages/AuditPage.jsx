import { useState } from 'react';
import { Pagination } from '../components/Pagination.jsx';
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
  const events = useResource('/staff/manage/events', user);
  const [action, setAction] = useState('');
  const [eventId, setEventId] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const params = new URLSearchParams({ page, pageSize, action, eventId });
  const audit = useResource('/staff/audit?' + params, user);
  const total = (audit.data || audit.previousData)?.total || 0;
  const currentPage = audit.data?.page || Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
  const titles = new Map((events.data?.events || []).map((event) => [event.id, event.title]));

  return (
    <section className="container-shell page-section">
      <h1>Audit log</h1>
      <p className="page-intro">Review staff and registration activity. Times are shown in Cebu time.</p>
      <div className="mt-5 grid max-w-2xl gap-3 sm:grid-cols-2">
        <Field id="audit-action" label="Action">
          {(control) => <select {...control} value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }}>
            <option value="">All actions</option>
            {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>}
        </Field>
        <Field id="audit-event" label="Event">
          {(control) => <select {...control} value={eventId} onChange={(event) => { setEventId(event.target.value); setPage(1); }}
            disabled={events.loading || Boolean(events.error)}>
            <option value="">All events</option>
            {Array.from(titles, ([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>}
        </Field>
      </div>
      {events.error && <ErrorNotice retry={events.retry}>Event filter options could not be loaded.</ErrorNotice>}
      {audit.loading && <LoadingNotice>Loading audit records…</LoadingNotice>}
      {audit.error && <ErrorNotice retry={audit.retry}>{audit.error.message}</ErrorNotice>}
      {audit.data && (audit.data.entries.length ? (
        <ol className="panel mt-5 divide-y divide-line">
          {audit.data.entries.map((entry) => (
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
      ) : <EmptyNotice title={action || eventId ? 'No matching actions' : 'No audit activity yet'}>
        {action || eventId ? 'Try a different action or event.' : 'New activity will appear here.'}
      </EmptyNotice>)}
      <Pagination label="Audit log" page={currentPage} pageSize={pageSize} total={total} loading={audit.loading}
        setPage={setPage} changeSize={(size) => { setPageSize(size); setPage(1); }} />
    </section>
  );
}
