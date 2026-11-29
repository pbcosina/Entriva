import { useRef, useState } from 'react';
import { ScanLine } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EventPicker } from '../components/staff.jsx';
import { ErrorNotice, Field } from '../components/ui.jsx';
import { request } from '../services/api.js';
import { formatDate, formatDateTime } from '../services/dates.js';
import { useStaffSession } from '../services/staffSession.jsx';
import { useResource } from '../services/useResource.js';

function CheckInResult({ value }) {
  const results = {
    checked_in: ['success', 'Checked in', value.fullName],
    already_checked_in: ['warning', 'Already checked in', value.checkedInAt && 'First check-in: ' + formatDateTime(value.checkedInAt) + ' (Cebu time)'],
    invalid: ['error', 'Invalid ticket', 'Check the code and make sure it belongs to this event.'],
    wrong_day: ['error', 'Check-in is closed today', value.eventDay && 'Check-in is available on ' + formatDate(value.eventDay + 'T00:00:00+08:00') + ' (Cebu time).'],
  };
  const [tone, title, text] = results[value.result];
  return (
    <div className={'status status-' + tone} role="status">
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{text}</p>
    </div>
  );
}

export function CheckInPage() {
  const { user } = useStaffSession();
  const events = useResource('/staff/events', user);
  const [params, setParams] = useSearchParams();
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const codeInput = useRef(null);
  const eventId = params.get('event') || '';
  const selected = events.data?.events.some(({ id }) => id === eventId) ? eventId : '';

  function select(id) {
    setCode('');
    setResult(null);
    setError('');
    setParams(id ? { event: id } : {}, { replace: true });
  }

  async function submit(event) {
    event.preventDefault();
    if (!selected || !code.trim() || pending) return;
    setPending(true);
    setResult(null);
    setError('');
    try {
      const value = await request('/staff/events/' + encodeURIComponent(selected) + '/check-in', {
        user, data: { ticketCode: code },
      });
      setResult(value);
      setCode('');
      codeInput.current?.focus();
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="container-shell page-section">
      <div className="narrow-content">
        <h1>Check in attendees</h1>
        <p className="page-intro">Choose the event, then enter or paste the code from the attendee’s ticket.</p>
        <form className="panel form-stack mt-6" onSubmit={submit} aria-busy={pending}>
          <EventPicker state={events} eventId={selected} onSelect={select} disabled={pending} />
          {events.data?.events.length > 0 && (
            <>
              <Field id="check-in-code" label="Ticket code">
                {(control) => (
                  <input {...control} ref={codeInput} value={code} onChange={(event) => setCode(event.target.value)}
                    autoCapitalize="characters" spellCheck={false} autoComplete="off" required disabled={!selected} readOnly={pending} />
                )}
              </Field>
              <button className="button self-start" disabled={pending || !selected || !code.trim()}>
                <ScanLine size={17} aria-hidden="true" /> {pending ? 'Checking ticket…' : 'Check in'}
              </button>
            </>
          )}
          {error && <ErrorNotice>{error}</ErrorNotice>}
          {result && <CheckInResult value={result} />}
        </form>
      </div>
    </section>
  );
}
