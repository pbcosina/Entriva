import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EventFacts } from '../components/events.jsx';
import { ErrorNotice, Field, LoadingNotice } from '../components/ui.jsx';
import { request } from '../services/api.js';
import { useResource } from '../services/useResource.js';

const registrationFields = [
  { id: 'fullName', label: 'Full name', type: 'text', autoComplete: 'name', maxLength: 100 },
  { id: 'email', label: 'Email address', type: 'email', autoComplete: 'email', maxLength: 254 },
  { id: 'mobile', label: 'Philippine mobile number', type: 'tel', autoComplete: 'tel-national', inputMode: 'numeric', hint: 'Use 11 digits starting with 09.' },
];

function validate(values) {
  const fields = {};
  if (!values.fullName) fields.fullName = 'Enter your full name.';
  if (!values.email) fields.email = 'Enter your email address.';
  else if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(values.email)) fields.email = 'Enter a valid email address.';
  if (!values.mobile) fields.mobile = 'Enter your mobile number.';
  else if (!/^09\d{9}$/.test(values.mobile)) fields.mobile = 'Use 11 digits starting with 09.';
  return fields;
}

function RegistrationForm({ path, waiting }) {
  const navigate = useNavigate();
  const [fields, setFields] = useState({});
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(Array.from(new FormData(form), ([key, value]) => [key, value.trim()]));
    const errors = validate(values);
    setFields(errors);
    setMessage('');
    const first = Object.keys(errors)[0];
    if (first) {
      form.elements.namedItem(first)?.focus();
      return;
    }

    setPending(true);
    try {
      const ticket = await request(path + (waiting ? '/waitlist' : '/registrations'), { data: values });
      navigate('/ticket', { state: { ticket }, replace: true });
    } catch (error) {
      const fieldErrors = error.fields || {};
      setFields(fieldErrors);
      setMessage(error.message);
      const firstError = Object.keys(fieldErrors)[0];
      if (firstError) requestAnimationFrame(() => form.elements.namedItem(firstError)?.focus());
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="panel form-stack" onSubmit={submit} noValidate aria-busy={pending}>
      {registrationFields.map(({ id, label, hint, ...input }) => (
        <Field key={id} id={id} label={label} hint={hint} error={fields[id]}>
          {(control) => <input {...input} {...control} name={id} required readOnly={pending} />}
        </Field>
      ))}
      {message && <ErrorNotice>{message}{fields.email && message.includes('already registered') && (
        <> <Link className="text-link" to="/find-ticket">Find my ticket</Link></>
      )}{message === 'This event is full.' && (
        <> <Link className="text-link" to={path + '/waitlist'}>Join waitlist</Link></>
      )}{message.startsWith('A spot is available.') && (
        <> <Link className="text-link" to={path + '/register'}>Register</Link></>
      )}</ErrorNotice>}
      <button className="button self-start" disabled={pending}>
        {pending ? 'Submitting…' : waiting ? 'Join waitlist' : 'Confirm registration'}
      </button>
    </form>
  );
}

export function RegistrationPage({ waiting = false }) {
  const { eventId } = useParams();
  const path = '/events/' + encodeURIComponent(eventId);
  const { data: event, loading, error, retry } = useResource(path);
  const canSubmit = event?.availability === (waiting ? 'full' : 'open');

  return (
    <section className="container-shell page-section">
      <Link className="back-link" to={'/events/' + eventId}><ArrowLeft size={17} aria-hidden="true" /> Event details</Link>
      <h1>{waiting ? 'Join the waitlist' : 'Register for an event'}</h1>
      {loading && <LoadingNotice>Loading registration…</LoadingNotice>}
      {error && <ErrorNotice retry={error.status === 404 ? undefined : retry}>{error.message}</ErrorNotice>}
      {event && (
        <>
          <p className="page-intro registration-title">{event.title}</p>
          <div className="event-detail registration-detail">
            {canSubmit ? <RegistrationForm key={eventId + String(waiting)} path={path} waiting={waiting} /> : (
              <div>
                <ErrorNotice>{event.availability === 'full' ? 'This event is full.' : event.availability === 'open' ? 'A spot is available.' : 'Registration is closed for this event.'}</ErrorNotice>
                {event.availability === 'full' && <Link className="button" to={path + '/waitlist'}>Join waitlist</Link>}
                {event.availability === 'open' && <Link className="button" to={path + '/register'}>Register</Link>}
              </div>
            )}
            <aside className="panel fact-panel registration-summary">
              <h2 className="text-xl">Your event</h2>
              <EventFacts event={event} showSpots />
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
