import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pencil, Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { pageRows, Pagination, usePagination } from '../components/Pagination.jsx';
import { DateControl, DateTimeFilter, optionEntries, SelectControl, TimeControl } from '../components/Pickers.jsx';
import { useToast } from '../components/Toast.jsx';
import { ConfirmDialog, EmptyNotice, ErrorNotice, Field, LoadingNotice, RecordCell } from '../components/ui.jsx';
import { request } from '../services/api.js';
import { defaultDateFilter, hasDateWindow, matchesDateWindow } from '../services/dateFilters.js';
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
  const [dateFilter, setDateFilter] = useState(defaultDateFilter);
  const [selection, setSelection] = useState([]);
  const events = data?.events || [];
  const query = search.trim().toLowerCase();
  const dateWindow = hasDateWindow(dateFilter);
  const matches = events.filter(({ title, venue, startsAt }) =>
    [title, venue].some((value) => value.toLowerCase().includes(query)) && (!dateWindow || matchesDateWindow(startsAt, dateFilter)));
  const filtered = matches.filter((event) => !tab || event.status === tab);
  if (dateFilter.order === 'asc') filtered.sort((first, second) => first.startsAt.localeCompare(second.startsAt));
  const pagination = usePagination(filtered.length);
  const rows = pageRows(filtered, pagination);
  const selected = rows.filter((event) => selection.includes(event.id));
  const drafts = selected.filter((event) => event.status === 'draft');
  const published = selected.filter((event) => event.status === 'published');
  const allSelected = rows.length > 0 && selected.length === rows.length;
  const pageSelection = {
    'aria-label': 'Select all events on this page',
    checked: allSelected,
    mixed: selected.length > 0 && !allSelected,
    disabled: !rows.length,
    onChange: (event) => setSelection(event.target.checked ? rows.map(({ id }) => id) : []),
  };
  const scheduleFilter = {
    value: dateFilter, context: 'Scheduled event start',
    onApply(next) { setDateFilter(next); resetPage(); },
  };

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
          <div className="table-scroll record-frame mt-4" role="region" aria-label="Manage events table">
            <div className="manage-page-select"><SelectionCheckbox {...pageSelection} /> <span aria-hidden="true">Select page</span>
              <DateTimeFilter {...scheduleFilter} mobile />
            </div>
            <table className="data-table manage-events-table responsive-data" role="table">
              <caption className="sr-only">Manage events. Times are shown in Cebu time.</caption>
              <thead role="rowgroup"><tr role="row">
                <th scope="col" role="columnheader"><span className="sr-only">Selection</span><SelectionCheckbox {...pageSelection} /></th>
                <th scope="col" role="columnheader">Event name</th>
                <th scope="col" role="columnheader" aria-sort={dateFilter.order === 'asc' ? 'ascending' : 'descending'}>
                  <span className="date-filter-header">Date and time<DateTimeFilter {...scheduleFilter} /></span>
                </th>
                {['Venue', 'Registered / capacity', 'Status', 'Actions'].map((label) => <th key={label} scope="col" role="columnheader">{label}</th>)}
              </tr></thead>
              <tbody role="rowgroup">{rows.map((event) => (
                <tr key={event.id} role="row" data-selected={selection.includes(event.id)}>
                  <td className="record-select" role="cell"><SelectionCheckbox aria-label={'Select ' + event.title} checked={selection.includes(event.id)}
                    onChange={({ target }) => setSelection((ids) => target.checked ? [...ids, event.id] : ids.filter((id) => id !== event.id))} /></td>
                  <RecordCell heading>{event.title}</RecordCell>
                  <RecordCell label="Date and time"><time dateTime={event.startsAt} className="block font-medium">{formatCompactDate(event.startsAt)}</time><span className="text-muted">{eventTime(event)}</span></RecordCell>
                  <RecordCell label="Venue">{event.venue}</RecordCell>
                  <RecordCell label="Registered">{event.registeredCount} / {event.capacity}</RecordCell>
                  <RecordCell label="Status"><span className={'badge ' + (event.status === 'published' ? 'badge-open' : 'badge-closed')}>{labels[event.status]}</span></RecordCell>
                  <RecordCell label="Actions"><div className="event-row-actions">
                    {event.status === 'draft' && <button className="text-link" type="button" aria-label={'Publish ' + event.title}
                      onClick={() => setAction({ targets: [event], status: 'published' })}>Publish</button>}
                    {event.status === 'published' && <button className="text-link" type="button" aria-label={'Close registration for ' + event.title}
                      onClick={() => setAction({ targets: [event], status: 'closed' })}>Close registration</button>}
                    {event.status === 'closed' && <span className="text-muted">—</span>}
                  </div></RecordCell>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <Pagination {...pagination} label="Manage events" setPage={(page) => {
            if (page !== pagination.page) { setSelection([]); pagination.setPage(page); }
          }} changeSize={(size) => { setSelection([]); pagination.changeSize(size); }} />
          {!rows.length && <EmptyNotice title={events.length ? 'No matching events' : 'No events yet'}>
            {events.length ? 'Try a different search or filter.' : 'Create an event to get started.'}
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

  function renderField({ id, label, ...props }) {
    return <Field key={id} id={id} label={label} error={fields[id]}
      hint={id === 'capacity' && event ? event.registeredCount + ' active registrations.' : undefined}>
      {(control) => {
        if (props.type === 'date' || props.type === 'time') {
          const ScheduleControl = props.type === 'date' ? DateControl : TimeControl;
          return <ScheduleControl control={control} name={id} defaultValue={initial[id]} disabled={pending} />;
        }
        const config = { ...control, ...props, name: id, defaultValue: initial[id], required: true, readOnly: pending };
        if (id === 'description') return <textarea {...config} rows={5} />;
        return <input {...config} />;
      }}
    </Field>;
  }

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
      const firstInvalid = Object.keys(validation)[0];
      if (firstInvalid) {
        setError(failure.message);
        requestAnimationFrame(() => {
          const field = document.getElementById(firstInvalid);
          (field?.querySelector('[role="spinbutton"]') ?? field)?.focus();
        });
      } else notify('error', failure.message);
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
      <form className="form-stack mt-7" onSubmit={submit} noValidate aria-busy={pending}>
        <div className="editor-grid">
          <section className="panel form-stack" aria-labelledby="event-content-heading">
            <h2 id="event-content-heading" className="text-xl">Event details</h2>
            {inputs.slice(0, 3).map(renderField)}
          </section>
          <div className="form-stack">
            <section className="panel form-stack" aria-labelledby="event-schedule-heading" aria-describedby="event-timezone">
              <div><h2 id="event-schedule-heading" className="text-xl">Schedule</h2><p id="event-timezone" className="field-hint mt-1">Cebu time (UTC+08:00)</p></div>
              {renderField(inputs[3])}
              <div className="event-form-grid">{inputs.slice(4, 6).map(renderField)}</div>
            </section>
            <section className="panel form-stack" aria-labelledby="event-registration-heading">
              <h2 id="event-registration-heading" className="text-xl">Registration</h2>
              {renderField(inputs[6])}
              <Field id="status" label="Status" error={fields.status}>
                {(control) => <SelectControl control={control} name="status" options={optionEntries(labels)}
                  defaultValue={event?.status || 'draft'} disabled={pending} />}
              </Field>
            </section>
          </div>
        </div>
        {error && <ErrorNotice>{error}</ErrorNotice>}
        <div className="editor-actions">
          <button className="button" disabled={pending}>{pending ? 'Saving…' : event ? 'Save changes' : 'Create event'}</button>
        </div>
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
      <div className="max-w-5xl">
        <h1>{eventId ? 'Edit event' : 'Create an event'}</h1>
        {loading && <LoadingNotice>Loading event…</LoadingNotice>}
        {error && <ErrorNotice retry={error.status === 404 ? undefined : retry}>{error.message}</ErrorNotice>}
        {(!eventId || data) && <EventForm key={eventId || 'new'} event={data} />}
      </div>
    </section>
  );
}
