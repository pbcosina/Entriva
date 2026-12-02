import { useState } from 'react';
import { ChevronDown, Download } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { RegistrationBadge } from '../components/events.jsx';
import { EventPicker } from '../components/staff.jsx';
import { pageRows, Pagination, usePagination } from '../components/Pagination.jsx';
import { useToast } from '../components/Toast.jsx';
import { ConfirmDialog, EmptyNotice, ErrorNotice, Field, LoadingNotice, RecordCell } from '../components/ui.jsx';
import { request } from '../services/api.js';
import { formatDateTime } from '../services/dates.js';
import { useStaffSession } from '../services/staffSession.jsx';
import { useResource } from '../services/useResource.js';

function AttendeeTable({ data, onAction }) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const matches = data.attendees.filter(({ fullName, ticketCode }) =>
    fullName.toLowerCase().includes(query) || ticketCode.toLowerCase().includes(query));
  const waiting = data.attendees.filter((row) => row.status === 'waitlisted')
    .sort((a, b) => a.waitlistPosition - b.waitlistPosition);
  const pagination = usePagination(matches.length);
  const waitlistPages = usePagination(waiting.length);

  return (
    <div className="mt-6">
      <dl className="summary-strip">
        <div><dt>Registered / Capacity</dt><dd>{data.registered} / {data.capacity}</dd></div>
        <div><dt>Checked in / Registered</dt><dd>{data.checkedIn} / {data.registered}</dd></div>
      </dl>
      {waiting.length > 0 && (
        <details className="staff-disclosure mt-5">
          <summary>Waitlist <span>{waiting.length}</span><ChevronDown size={18} aria-hidden="true" /></summary>
          <div className="staff-disclosure-content">
            <button className="button" type="button" disabled={data.event.availability !== 'open'}
              onClick={() => onAction('promote', waiting[0])}>Promote next attendee</button>
            <ol className="mt-3 divide-y divide-line">
              {pageRows(waiting, waitlistPages).map((row) => <li key={row.ticketCode} className="flex items-baseline gap-3 py-2">
                <span className="font-semibold tabular-nums text-brand">#{row.waitlistPosition}</span>
                <span className="wrap-anywhere">{row.fullName}</span>
              </li>)}
            </ol>
            <Pagination {...waitlistPages} label="Waitlist" />
            {data.event.availability !== 'open' && <p className="field-hint">A spot must be available and registration must be open before a promotion.</p>}
          </div>
        </details>
      )}
      {data.attendees.length > 0 && (
        <div className="mt-5 max-w-sm">
          <Field id="attendee-search" label="Search attendees" hint="Search by name or ticket code.">
            {(control) => <input {...control} type="search" value={search} onChange={(event) => { setSearch(event.target.value); pagination.setPage(1); }} />}
          </Field>
        </div>
      )}
      {!matches.length ? (
        <EmptyNotice title={query ? 'No matching attendees' : 'No registrations yet'}>
          {query ? 'Try another name or ticket code.' : 'New registrations for this event will appear here.'}
        </EmptyNotice>
      ) : (
        <div>
          <div className="table-scroll record-frame mt-5" role="region" aria-label="Event attendees">
            <table className="data-table attendees-table responsive-data" role="table">
              <caption className="sr-only">Attendees for {data.event.title}. Times are in Cebu time.</caption>
              <thead role="rowgroup">
                <tr role="row">{['Full name', 'Email', 'Mobile number', 'Ticket code', 'Registered at', 'Registration status', 'Actions'].map((name) => (
                  <th key={name} scope="col" role="columnheader">{name}</th>
                ))}</tr>
              </thead>
              <tbody role="rowgroup">
                {pageRows(matches, pagination).map((row) => (
                  <tr key={row.ticketCode} role="row">
                    <RecordCell heading>{row.fullName}</RecordCell>
                    <RecordCell label="Email">{row.email}</RecordCell><RecordCell label="Mobile number">{row.mobile}</RecordCell>
                    <RecordCell label="Ticket code"><code>{row.ticketCode}</code></RecordCell>
                    <RecordCell label="Registered at">{formatDateTime(row.registeredAt)}</RecordCell>
                    <RecordCell label="Status"><RegistrationBadge status={row.status} /></RecordCell>
                    <RecordCell label="Actions">
                      {['confirmed', 'waitlisted'].includes(row.status) && (
                        <button className="text-link whitespace-nowrap" type="button" aria-label={'Cancel registration for ' + row.fullName} onClick={() => onAction('cancel', row)}>Cancel</button>
                      )}
                      {row.status === 'checked_in' && (
                        <button className="text-link whitespace-nowrap" type="button" aria-label={'Undo check-in for ' + row.fullName} onClick={() => onAction('undo', row)}>Undo check-in</button>
                      )}
                      {row.status === 'cancelled' && <span className="text-muted">—</span>}
                    </RecordCell>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination {...pagination} label="Attendees" />
        </div>
      )}
    </div>
  );
}

export function AttendeesPage() {
  const { user } = useStaffSession();
  const notify = useToast();
  const events = useResource('/staff/manage/events', user);
  const [params, setParams] = useSearchParams();
  const [action, setAction] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const eventId = params.get('event') || '';
  const selected = events.data?.events.some(({ id }) => id === eventId) ? eventId : '';
  const attendees = useResource(selected ? '/staff/events/' + encodeURIComponent(selected) + '/attendees' : null, user);
  const config = {
    cancel: ['Cancel registration?', 'Cancel this registration for ', 'Cancel registration', 'Registration cancelled.'],
    promote: ['Promote the next attendee?', 'Confirm a spot for ', 'Promote attendee', 'Attendee promoted. Their QR ticket is available through Find my ticket.'],
    undo: ['Undo check-in?', 'Return this ticket to Confirmed for ', 'Undo check-in', 'Check-in undone.'],
  };

  async function runAction() {
    const { type, row } = action;
    const endpoint = '/staff/events/' + encodeURIComponent(selected);
    if (type === 'cancel') {
      await request(endpoint + '/registrations/' + row.ticketCode + '/cancel', { user, data: {} });
    } else if (type === 'promote') {
      await request(endpoint + '/waitlist/promote', { user, data: { expectedTicketCode: row.ticketCode } });
    } else {
      await request(endpoint + '/undo-check-in', { user, data: { ticketCode: row.ticketCode, checkedInAt: row.checkedInAt } });
    }
    notify('success', config[type][3]);
    attendees.retry();
  }

  async function download() {
    setExporting(true);
    setExportError('');
    try {
      const { blob, filename } = await request('/staff/events/' + encodeURIComponent(selected) + '/attendees.csv', { user, file: true });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setExportError(failure.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="container-shell page-section">
      <h1>Attendees</h1>
      <p className="page-intro">Review registrations and check-in status for an event. Times are shown in Cebu time.</p>
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <div className="w-full max-w-lg">
          <EventPicker state={events} eventId={selected} onSelect={(id) => {
            setExportError('');
            setParams(id ? { event: id } : {}, { replace: true });
          }} />
        </div>
        {attendees.data && (
          <button className="button button-secondary" type="button" disabled={exporting} onClick={download}>
            <Download size={17} aria-hidden="true" /> {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
        )}
      </div>
      {exportError && <ErrorNotice>{exportError}</ErrorNotice>}
      {attendees.loading && <LoadingNotice>Loading attendees…</LoadingNotice>}
      {attendees.error && <ErrorNotice retry={attendees.retry}>{attendees.error.message}</ErrorNotice>}
      {attendees.data && <AttendeeTable key={selected} data={attendees.data} onAction={(type, row) => setAction({ type, row })} />}
      {action && <ConfirmDialog title={config[action.type][0]} description={config[action.type][1] + action.row.fullName + '.'}
        label={config[action.type][2]} danger={action.type === 'cancel'} onClose={() => setAction(null)} onConfirm={runAction} />}
    </section>
  );
}
