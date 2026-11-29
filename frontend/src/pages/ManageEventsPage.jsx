import { useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EventFacts } from '../components/events.jsx';
import { ConfirmDialog, EmptyNotice, ErrorNotice, Field, LoadingNotice } from '../components/ui.jsx';
import { request } from '../services/api.js';
import { eventInputTimes } from '../services/dates.js';
import { useStaffSession } from '../services/staffSession.jsx';
import { useResource } from '../services/useResource.js';

const endpoint = '/staff/manage/events';
const labels = { draft: 'Draft', published: 'Published', closed: 'Closed' };

export function ManageEventsPage() {
  const { user } = useStaffSession();
  const { data, loading, error, retry } = useResource(endpoint, user);
  const [action, setAction] = useState(null);
  const [notice, setNotice] = useState('');

  return (
    <section className="container-shell page-section">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h1>Manage events</h1><p className="page-intro">Create drafts, publish events, and close registration.</p></div>
        <Link className="button" to="/staff/events/new"><Plus size={17} aria-hidden="true" /> New event</Link>
      </div>
      {notice && <p className="status status-success mt-5" role="status">{notice}</p>}
      {loading && <LoadingNotice>Loading events…</LoadingNotice>}
      {error && <ErrorNotice retry={retry}>{error.message}</ErrorNotice>}
      {data && (data.events.length ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {data.events.map((event) => (
            <article className="panel" key={event.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="text-xl wrap-anywhere">{event.title}</h2>
                <span className={'badge ' + (event.status === 'published' ? 'badge-open' : 'badge-closed')}>{labels[event.status]}</span>
              </div>
              <EventFacts event={event} />
              <p className="mt-3 text-sm text-muted">{event.registeredCount} / {event.capacity} registered</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link className="button button-secondary" to={'/staff/events/' + event.id + '/edit'}>Edit event</Link>
                {event.status === 'draft' && <button className="button" type="button" onClick={() => setAction({ event, status: 'published' })}>Publish</button>}
                {event.status === 'published' && <button className="button button-secondary" type="button" onClick={() => setAction({ event, status: 'closed' })}>Close registration</button>}
              </div>
            </article>
          ))}
        </div>
      ) : <EmptyNotice title="No events yet">Create an event to get started.</EmptyNotice>)}
      {action && <ConfirmDialog
        title={action.status === 'published' ? 'Publish this event?' : 'Close registration?'}
        description={action.status === 'published' ? action.event.title + ' will be visible on the public events page if it has not ended.' : 'New registrations and waitlist promotions will stop for ' + action.event.title + '.'}
        label={action.status === 'published' ? 'Publish event' : 'Close registration'}
        danger={action.status === 'closed'}
        onClose={() => setAction(null)}
        onConfirm={async () => {
          await request(endpoint + '/' + action.event.id + '/status', { user, data: { status: action.status } });
          setNotice(action.status === 'published' ? 'Event published.' : 'Registration closed.');
          retry();
        }}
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
      navigate('/staff/events', { replace: true });
    } catch (failure) {
      setFields(failure.fields || {});
      setError(failure.message);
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
