import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pencil, Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { pageRows, Pagination, usePagination } from '../components/Pagination.jsx';
import { useToast } from '../components/Toast.jsx';
import { ConfirmDialog, EmptyNotice, ErrorNotice, Field, LoadingNotice } from '../components/ui.jsx';
import { request } from '../services/api.js';
import { eventInputTimes, eventTime, formatCompactDate } from '../services/dates.js';
import { useStaffSession } from '../services/staffSession.jsx';
import { useResource } from '../services/useResource.js';

const endpoint = '/staff/manage/events';
const labels = { draft: 'Draft', published: 'Published', closed: 'Closed' };
const statusTabs = Object.entries({ '': 'All Events', ...labels });

function SelectionCheckbox({ mixed = false, ...props }) {
  const input = useRef(null);
  useEffect(() => { input.current.indeterminate = mixed; }, [mixed]);
  return <label className="event-checkbox"><input ref={input} type="checkbox" {...props} /></label>;
}

const editPath = (id) => '/staff/events/' + encodeURIComponent(id) + '/edit';

export function ManageEventsPage() {
  const { user } = useStaffSession();
  const notify = useToast();
  const { data, loading, error, retry } = useResource(endpoint, user);
  const [action, setAction] = useState(null);
  const [tab, setTab] = useState('');
  const [search, setSearch] = useState('');
  const [selection, setSelection] = useState([]);
  const events = data?.events || [];
  const query = search.trim().toLowerCase();
  const matches = events.filter(({ title, venue }) => [title, venue].some((value) => value.toLowerCase().includes(query)));
  const filtered = matches.filter((event) => !tab || event.status === tab);
  const pagination = usePagination(filtered.length);
  const rows = pageRows(filtered, pagination);
  const selected = rows.filter((event) => selection.includes(event.id));
  const drafts = selected.filter((event) => event.status === 'draft');
  const published = selected.filter((event) => event.status === 'published');
  const allSelected = rows.length > 0 && selected.length === rows.length;

  function resetPage() {
    setSelection([]);
    pagination.setPage(1);
  }

  function changeTab(status) {
    if (status === tab) return;
    setTab(status);
    resetPage();
  }

  function navigateTabs(event, index) {
    const last = statusTabs.length - 1;
    const target = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (!Number.isInteger(target)) return;
    event.preventDefault();
    event.currentTarget.parentElement.children[target].focus();
    changeTab(statusTabs[target][0]);
  }

  async function changeStatus() {
    const { targets, status } = action;
    const failures = [];
    for (let start = 0; start < targets.length; start += 5) {
      const batch = targets.slice(start, start + 5);
      const results = await Promise.allSettled(batch.map((event) => request(endpoint + '/' + encodeURIComponent(event.id) + '/status', {
        user, data: { status, expectedStatus: event.status },
      })));
      for (const [index, result] of results.entries()) {
        if (result.status === 'rejected') {
          failures.push(batch[index].title + ' — ' + result.reason.message);
        }
      }
    }
    const changed = targets.length - failures.length;
    const message = changed + (changed === 1 ? ' event ' : ' events ') + (status === 'published' ? 'published.' : 'closed.');
    notify(failures.length ? (changed ? 'warning' : 'error') : 'success',
      failures.length ? message + ' ' + failures.length + ' failed.' : message, failures);
    setSelection([]);
    retry();
  }

  return (
    <section className="container-shell page-section max-sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h1>Manage events</h1><p className="page-intro">Create drafts, publish events, and close registration.</p></div>
        <Link className="button" to="/staff/events/new"><Plus size={17} aria-hidden="true" /> New event</Link>
      </div>
      {loading && <LoadingNotice>Loading events…</LoadingNotice>}
      {error && <ErrorNotice retry={retry}>{error.message}</ErrorNotice>}
      {data && <>
        <div className="mt-6 max-w-sm">
          <Field id="manage-event-search" label="Search events">
            {(control) => <input {...control} type="search" placeholder="Search by name or venue" value={search}
              onChange={(event) => { setSearch(event.target.value); resetPage(); }} />}
          </Field>
        </div>
        <div className="event-filters" role="tablist" aria-label="Event status">
          {statusTabs.map(([status, label], index) => (
            <button key={status} id={'event-tab-' + (status || 'all')} type="button" role="tab" aria-selected={tab === status}
              aria-controls="event-status-results" tabIndex={tab === status ? 0 : -1}
              onClick={() => changeTab(status)} onKeyDown={(event) => navigateTabs(event, index)}>
              {label} <span>{status ? matches.filter((event) => event.status === status).length : matches.length}</span>
            </button>
          ))}
        </div>
        <div id="event-status-results" role="tabpanel" aria-labelledby={'event-tab-' + (tab || 'all')} tabIndex={rows.length ? undefined : 0}>
          <p className="sr-only" role="status">{selected.length} selected</p>
          {selected.length > 0 && <div className="event-bulk" role="group" aria-label="Selected event actions">
            <span className="font-semibold">{selected.length} selected</span>
            <button className="button button-secondary" type="button" disabled={!drafts.length}
              onClick={() => setAction({ targets: drafts, status: 'published', bulk: true })}>Publish ({drafts.length})</button>
            <button className="button button-secondary" type="button" disabled={!published.length}
              onClick={() => setAction({ targets: published, status: 'closed', bulk: true })}>Close registration ({published.length})</button>
            {selected.length === 1 && <Link className="button button-secondary icon-button" to={editPath(selected[0].id)}
              title="Edit" aria-label={'Edit ' + selected[0].title}><Pencil size={17} aria-hidden="true" /></Link>}
            <button className="button button-secondary" type="button" onClick={() => setSelection([])}>Clear selection</button>
          </div>}
          {rows.length ? <>
            <p className="mt-4 text-sm text-muted md:hidden" id="manage-events-scroll">Scroll the table to see more columns.</p>
            <div className="table-scroll mt-2 md:mt-4" tabIndex={0} role="region" aria-label="Manage events table" aria-describedby="manage-events-scroll">
              <table className="data-table manage-events-table">
                <caption className="sr-only">Manage events. Times are shown in Cebu time.</caption>
                <thead><tr>
                  <th scope="col"><SelectionCheckbox aria-label="Select all events on this page" checked={allSelected}
                    mixed={selected.length > 0 && !allSelected} onChange={(event) => setSelection(event.target.checked ? rows.map(({ id }) => id) : [])} /></th>
                  {['Event name', 'Date and time', 'Venue', 'Registered / capacity', 'Status', 'Actions'].map((label) => <th key={label} scope="col">{label}</th>)}
                </tr></thead>
                <tbody>{rows.map((event) => (
                  <tr key={event.id} data-selected={selection.includes(event.id)}>
                    <td><SelectionCheckbox aria-label={'Select ' + event.title} checked={selection.includes(event.id)}
                      onChange={({ target }) => setSelection((ids) => target.checked ? [...ids, event.id] : ids.filter((id) => id !== event.id))} /></td>
                    <th scope="row" className="font-semibold wrap-anywhere">{event.title}</th>
                    <td><time dateTime={event.startsAt} className="block font-medium">{formatCompactDate(event.startsAt)}</time><span className="text-muted">{eventTime(event)}</span></td>
                    <td className="wrap-anywhere">{event.venue}</td>
                    <td>{event.registeredCount} / {event.capacity}</td>
                    <td><span className={'badge ' + (event.status === 'published' ? 'badge-open' : 'badge-closed')}>{labels[event.status]}</span></td>
                    <td><div className="event-row-actions">
                      {event.status === 'draft' && <button className="text-link" type="button" aria-label={'Publish ' + event.title}
                        onClick={() => setAction({ targets: [event], status: 'published' })}>Publish</button>}
                      {event.status === 'published' && <button className="text-link" type="button" aria-label={'Close registration for ' + event.title}
                        onClick={() => setAction({ targets: [event], status: 'closed' })}>Close registration</button>}
                      {event.status === 'closed' && <span className="text-muted">—</span>}
                    </div></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <Pagination {...pagination} label="Manage events" setPage={(page) => {
              if (page !== pagination.page) { setSelection([]); pagination.setPage(page); }
            }} changeSize={(size) => { setSelection([]); pagination.changeSize(size); }} />
          </> : <EmptyNotice title={events.length ? 'No matching events' : 'No events yet'}>
            {events.length ? 'Try a different search or status.' : 'Create an event to get started.'}
          </EmptyNotice>}
        </div>
      </>}
      {action && <ConfirmDialog
        title={action.status === 'published' ? 'Publish ' + (action.bulk ? 'selected drafts?' : 'this event?') : 'Close registration?'}
        description={(action.bulk
          ? action.targets.length + ' eligible ' + (action.targets.length === 1 ? 'event will change status.' : 'events will change status.')
          : action.targets[0].title + ' will be ' + (action.status === 'published' ? 'published.' : 'closed.')) +
          (action.status === 'published' ? ' Upcoming and ongoing published events appear on the public events page.' : ' New registrations and waitlist promotions will stop.')}
        label={action.status === 'published' ? 'Publish' : 'Close registration'}
        danger={action.status === 'closed'}
        onClose={() => setAction(null)}
        onConfirm={changeStatus}
      />}
    </section>
  );
}

const inputs = [
  { id: 'title', label: 'Title', maxLength: 120 },
  { id: 'venue', label: 'Venue', maxLength: 160 },
  { id: 'description', label: 'Description', maxLength: 2500 },
  { id: 'date', label: 'Date', type: 'date' },
  { id: 'startTime', label: 'Start time', type: 'time' },
  { id: 'endTime', label: 'End time', type: 'time' },
  { id: 'capacity', label: 'Capacity', type: 'number', min: 1, step: 1 },
];

function EventForm({ event }) {
  const { user } = useStaffSession();
  const notify = useToast();
  const navigate = useNavigate();
  const [fields, setFields] = useState({});
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [closing, setClosing] = useState(null);
  const start = event && eventInputTimes(event.startsAt);
  const end = event && eventInputTimes(event.endsAt);
  const initial = { ...event, date: start?.date, startTime: start?.time, endTime: end?.time };

  async function save(data) {
    setFields({});
    setError('');
    setPending(true);
    try {
      await request(event ? endpoint + '/' + event.id : endpoint, {
        user, data, method: event ? 'PUT' : 'POST',
      });
      let message = event ? 'Event updated.' : 'Event created.';
      if (data.status === 'published' && event?.status !== 'published') message = event ? 'Event published.' : 'Event created and published.';
      if (event?.status === 'published' && data.status === 'closed') message = 'Registration closed.';
      notify('success', message);
      navigate('/staff/events', { replace: true });
    } catch (failure) {
      const validation = failure.fields || {};
      setFields(validation);
      if (Object.keys(validation).length) setError(failure.message);
      else notify('error', failure.message);
    } finally {
      setPending(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    if (pending) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (event?.status === 'published' && data.status === 'closed') setClosing(data);
    else save(data);
  }

  return (
    <>
      <form className="panel form-stack mt-6" onSubmit={submit} noValidate aria-busy={pending}>
        <div className="event-form-grid">
          {inputs.map(({ id, label, ...props }) => (
            <div key={id} className={['title', 'venue', 'description'].includes(id) ? 'sm:col-span-2' : ''}>
              <Field id={id} label={label} error={fields[id]} hint={id === 'capacity' && event ? event.registeredCount + ' active registrations.' : undefined}>
                {(control) => id === 'description'
                  ? <textarea {...control} {...props} name={id} rows={4} defaultValue={initial[id]} required readOnly={pending} />
                  : <input {...control} {...props} name={id} defaultValue={initial[id]} required readOnly={pending} />}
              </Field>
            </div>
          ))}
          <Field id="status" label="Status" error={fields.status}>
            {(control) => (
              <select {...control} name="status" defaultValue={event?.status || 'draft'} disabled={pending}>
                {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            )}
          </Field>
        </div>
        {error && <ErrorNotice>{error}</ErrorNotice>}
        <button className="button self-start" disabled={pending}>{pending ? 'Saving…' : event ? 'Save changes' : 'Create event'}</button>
      </form>
      {closing && <ConfirmDialog title="Close registration?" description="New registrations and waitlist promotions will stop for this event." label="Save and close" danger
        onClose={() => setClosing(null)} onConfirm={() => save(closing)} />}
    </>
  );
}

export function EventEditorPage() {
  const { user } = useStaffSession();
  const { eventId } = useParams();
  const { data, loading, error, retry } = useResource(eventId ? endpoint + '/' + eventId : null, user);
  return (
    <section className="container-shell page-section">
      <Link className="back-link" to="/staff/events"><ArrowLeft size={17} aria-hidden="true" /> Manage events</Link>
      <div className="max-w-2xl">
        <h1>{eventId ? 'Edit event' : 'Create an event'}</h1>
        <p className="page-intro">Enter the event date and times in Cebu time.</p>
        {loading && <LoadingNotice>Loading event…</LoadingNotice>}
        {error && <ErrorNotice retry={error.status === 404 ? undefined : retry}>{error.message}</ErrorNotice>}
        {(!eventId || data) && <EventForm key={eventId || 'new'} event={data} />}
      </div>
    </section>
  );
}
