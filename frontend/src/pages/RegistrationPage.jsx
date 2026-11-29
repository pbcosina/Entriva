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

function RegistrationForm({ path }) {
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
      const ticket = await request(path + '/registrations', { data: values });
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
      {message && <ErrorNotice>{message}</ErrorNotice>}
      <button className="button self-start" disabled={pending}>{pending ? 'Registering…' : 'Confirm registration'}</button>
    </form>
  );
}

export function RegistrationPage() {
  const { eventId } = useParams();
  const path = '/events/' + encodeURIComponent(eventId);
  const { data: event, loading, error, retry } = useResource(path);

  return (
    <section className="container-shell page-section">
      <Link className="back-link" to={'/events/' + eventId}><ArrowLeft size={17} aria-hidden="true" /> Event details</Link>
      <h1>Register for an event</h1>
      {loading && <LoadingNotice>Loading registration…</LoadingNotice>}
      {error && <ErrorNotice retry={error.status === 404 ? undefined : retry}>{error.message}</ErrorNotice>}
      {event && (
        <>
          <p className="page-intro">{event.title}</p>
          <div className="event-detail registration-detail">
            {event.availability === 'open' ? <RegistrationForm key={eventId} path={path} /> : (
              <ErrorNotice>{event.availability === 'full' ? 'This event is full.' : 'Registration is closed for this event.'}</ErrorNotice>
            )}
            <aside className="panel">
              <h2 className="text-xl">Your event</h2>
              <EventFacts event={event} showSpots />
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
