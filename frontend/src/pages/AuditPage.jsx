import { useState } from 'react';
import { Pagination } from '../components/Pagination.jsx';
import { DateTimeFilter, EventCombobox, optionEntries, SelectControl } from '../components/Pickers.jsx';
import { EmptyNotice, ErrorNotice, Field, LoadingNotice } from '../components/ui.jsx';
import { formatCompactDate, formatTime } from '../services/dates.js';
import { defaultDateFilter, hasDateWindow } from '../services/dateFilters.js';
import { useStaffSession } from '../services/staffSession.jsx';
import { useResource } from '../services/useResource.js';

const labels = {
  event_created: 'Event created', event_edited: 'Event edited', event_published: 'Event published',
  event_closed: 'Event closed', registration_cancelled: 'Registration cancelled', waitlist_promoted: 'Waitlist promoted',
  checked_in: 'Checked in', check_in_undone: 'Check-in undone', staff_created: 'Staff account created',
  staff_permissions_changed: 'Staff access changed',
};

const columns = ['Date & time', 'Action', 'Performed by', 'Role', 'Target', 'Details'];
const roles = { organizer: 'Organizer', door_staff: 'Door staff', attendee: 'Attendee' };
const actionTones = {
  event_published: 'open', checked_in: 'open', waitlist_promoted: 'open',
  event_closed: 'full', registration_cancelled: 'full', check_in_undone: 'full',
};
const words = (value) => String(value).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replaceAll('_', ' ');
const fieldNames = { startsAt: 'start time', endsAt: 'end time' };
const label = (value) => {
  const text = words(value);
  return text.charAt(0).toUpperCase() + text.slice(1);
};

function detailLines(details = {}) {
  const { previousStatus, status, previousRole, role, fields, ...rest } = details ?? {};
  const lines = [];
  if (status) lines.push(previousStatus ? 'Status changed from ' + label(previousStatus) + ' to ' + label(status) : 'Status set to ' + label(status));
  if (role) lines.push(previousRole ? 'Role changed from ' + label(previousRole) + ' to ' + label(role) : 'Role set to ' + label(role));
  if (Array.isArray(fields) && fields.length) lines.push('Updated ' + fields.map((field) => fieldNames[field] || words(field)).join(', '));
  for (const [key, value] of Object.entries(rest)) {
    lines.push(label(key) + ' · ' + (typeof value === 'object' ? JSON.stringify(value) : String(value)));
  }
  return lines;
}

function AuditCell({ column, children, heading = false }) {
  const Cell = heading ? 'th' : 'td';
  return <Cell scope={heading ? 'row' : undefined} role={heading ? 'rowheader' : 'cell'}>
    <span className="audit-cell-label" aria-hidden="true">{columns[column]}</span>
    <div className="min-w-0 wrap-anywhere">{children}</div>
  </Cell>;
}

function AuditRow({ entry, eventTitle }) {
  const eventTarget = entry.eventId && entry.targetId === entry.eventId;
  const actor = entry.actorName || entry.actorId || '—';
  const target = (eventTarget && eventTitle) || entry.targetName || entry.targetId || '—';
  const action = labels[entry.action] || label(entry.action);
  const role = roles[entry.actorRole || entry.actorType] || (entry.actorRole ? label(entry.actorRole) : '—');
  const details = detailLines(entry.details);
  return (
    <tr role="row">
      <AuditCell column={0}>
        <time dateTime={entry.createdAt} className="whitespace-nowrap">
          {formatCompactDate(entry.createdAt)}
          <span className="text-muted max-lg:ml-2 lg:block">{formatTime(entry.createdAt)}</span>
        </time>
      </AuditCell>
      <AuditCell column={1} heading><span className={'badge badge-' + (actionTones[entry.action] || 'closed')}>{action}</span></AuditCell>
      <AuditCell column={2}><span title={entry.actorName ? entry.actorId : undefined}>{actor}</span></AuditCell>
      <AuditCell column={3}>{role}</AuditCell>
      <AuditCell column={4}>
        <span className="font-medium" title={target !== entry.targetId ? entry.targetId : undefined}>{target}</span>
        {entry.eventId && !eventTarget && <span className="block text-xs text-muted" title={entry.eventId}>{eventTitle || entry.eventId}</span>}
      </AuditCell>
      <AuditCell column={5}>
        {details.length ? <ul className="space-y-1 text-muted">{details.map((detail, index) => <li key={index}>{detail}</li>)}</ul>
          : <span className="text-muted">—</span>}
      </AuditCell>
    </tr>
  );
}

export function AuditPage() {
  const { user } = useStaffSession();
  const events = useResource('/staff/manage/events', user);
  const [action, setAction] = useState('');
  const [eventId, setEventId] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [dateFilter, setDateFilter] = useState(defaultDateFilter);
  const params = new URLSearchParams({ page, pageSize, action, eventId, ...dateFilter });
  const audit = useResource('/staff/audit?' + params, user);
  const total = (audit.data || audit.previousData)?.total || 0;
  const currentPage = audit.data?.page || Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
  const titles = new Map((events.data?.events || []).map((event) => [event.id, event.title]));
  const hasFilters = action || eventId || hasDateWindow(dateFilter);
  const auditFilter = {
    value: dateFilter, context: 'Recorded action',
    onApply(next) { setDateFilter(next); setPage(1); },
  };

  return (
    <section className="container-shell page-section max-sm:py-7">
      <h1>Audit log</h1>
      <p className="page-intro">Review staff and registration activity. Times are shown in Cebu time.</p>
      <div className="mt-5 grid max-w-2xl gap-3 sm:grid-cols-2">
        <Field id="audit-action" label="Action">
          {(control) => <SelectControl control={control} options={optionEntries({ all: 'All actions', ...labels })}
            value={action || 'all'} onChange={(value) => { setAction(value === 'all' ? '' : value); setPage(1); }} />}
        </Field>
        <Field id="audit-event" label="Event">
          {(control) => <EventCombobox control={control} events={events.data?.events || []} value={eventId}
            onChange={(value) => { setEventId(value); setPage(1); }} disabled={events.loading || Boolean(events.error)}
            placeholder="All events · search by name or date" />}
        </Field>
      </div>
      {events.error && <ErrorNotice retry={events.retry}>Event filter options could not be loaded.</ErrorNotice>}
      {audit.loading && <LoadingNotice>Loading audit records…</LoadingNotice>}
      {audit.error && <ErrorNotice retry={audit.retry}>{audit.error.message}</ErrorNotice>}
      <div className="audit-frame mt-5" aria-busy={audit.loading}>
        <div className="audit-mobile-filters"><DateTimeFilter {...auditFilter} mobile /></div>
        <table className="data-table audit-table" role="table">
          <caption className="sr-only">Audit log. Times are shown in Cebu time.</caption>
          <thead role="rowgroup"><tr role="row">
            <th scope="col" role="columnheader" aria-sort={dateFilter.order === 'asc' ? 'ascending' : 'descending'}>
              <span className="date-filter-header">{columns[0]}<DateTimeFilter {...auditFilter} /></span>
            </th>
            {columns.slice(1).map((column) => <th key={column} scope="col" role="columnheader">{column}</th>)}
          </tr></thead>
          <tbody role="rowgroup">
            {audit.data?.entries.map((entry) => <AuditRow key={entry.id} entry={entry} eventTitle={titles.get(entry.eventId)} />)}
          </tbody>
        </table>
      </div>
      {audit.data?.entries.length === 0 && <EmptyNotice title={hasFilters ? 'No matching actions' : 'No audit activity yet'}>
        {hasFilters ? 'Try a different action, event, or date and time filter.' : 'New activity will appear here.'}
      </EmptyNotice>}
      <Pagination label="Audit log" page={currentPage} pageSize={pageSize} total={total} loading={audit.loading}
        setPage={setPage} changeSize={(size) => { setPageSize(size); setPage(1); }} />
    </section>
  );
}
