import { useEffect, useRef, useState } from 'react';
import { ScanLine } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EventPicker } from '../components/staff.jsx';
import { CameraScanner } from '../components/CameraScanner.jsx';
import { useToast } from '../components/Toast.jsx';
import { ConfirmDialog, CooldownNotice, ErrorNotice, Field } from '../components/ui.jsx';
import { request } from '../services/api.js';
import { formatDate, formatDateTime } from '../services/dates.js';
import { useStaffSession } from '../services/staffSession.jsx';
import { useResource } from '../services/useResource.js';
import { useCooldown } from '../services/useCooldown.js';

function CheckInResult({ value }) {
  const invalidExplanation = {
    format: 'Copy the complete ticket code, including the ENT- prefix.',
    not_found: 'No ticket matches that code. Ask the attendee to show their original ticket.',
    wrong_event: 'This ticket belongs to a different event. Check the event you selected.',
  };
  const results = {
    already_checked_in: ['warning', 'Already checked in', value.checkedInAt && 'First check-in: ' + formatDateTime(value.checkedInAt) + ' (Cebu time)'],
    invalid: ['error', 'Invalid ticket', invalidExplanation[value.reason] || 'Check the code and the selected event.'],
    wrong_day: ['error', 'Check-in is closed today', value.eventDay && 'Check-in is available on ' + formatDate(value.eventDay + 'T00:00:00+08:00') + ' (Cebu time).'],
    waitlisted: ['error', 'On waitlist — not confirmed', 'An organizer must confirm a spot before this attendee can enter.'],
    cancelled: ['error', 'Cancelled', 'This registration was cancelled.'],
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
  const { user, staff } = useStaffSession();
  const notify = useToast();
  const cooldown = useCooldown('staff-check-in:' + staff.uid);
  const events = useResource('/staff/events', user);
  const [params, setParams] = useSearchParams();
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [undoTicket, setUndoTicket] = useState(null);
  const codeInput = useRef(null);
  const inFlight = useRef(false);
  const eventId = params.get('event') || '';
  const selected = events.data?.events.some(({ id }) => id === eventId) ? eventId : '';
  const counts = useResource(selected ? '/staff/events/' + encodeURIComponent(selected) + '/check-in-count' : null, user, 20000);

  useEffect(() => {
    if (!result?.fromCamera) return;
    const timer = setTimeout(() => setResult(null), 2000);
    return () => clearTimeout(timer);
  }, [result]);

  function select(id) {
    setCode('');
    setResult(null);
    setError('');
    setUndoTicket(null);
    setParams(id ? { event: id } : {}, { replace: true });
  }

  async function submit(event) {
    event.preventDefault();
    await checkTicket(code);
  }

  async function checkTicket(input, fromCamera = false) {
    const ticketCode = input.trim();
    if (!selected || !ticketCode || undoing || inFlight.current || cooldown.blocked()) return false;
    inFlight.current = true;
    setPending(true);
    setResult(null);
    setError('');
    setUndoTicket(null);
    try {
      const value = await request('/staff/events/' + encodeURIComponent(selected) + '/check-in', {
        user, data: { ticketCode },
      });
      if (value.result === 'checked_in') notify('success', 'Checked in', [value.fullName]);
      else setResult({ ...value, fromCamera });
      if (staff.role === 'organizer' && ['checked_in', 'already_checked_in'].includes(value.result)) {
        setUndoTicket({ ticketCode, checkedInAt: value.checkedInAt });
      }
      counts.retry();
      if (!fromCamera) {
        setCode('');
        codeInput.current?.focus();
      }
    } catch (failure) {
      if (!cooldown.handle(failure)) setError(failure.message);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
    return true;
  }

  return (
    <section className="container-shell page-section">
      <div className="max-w-4xl">
        <h1>Check in attendees</h1>
        <p className="page-intro">Choose the event, then scan the QR or enter the code from the attendee’s ticket.</p>
        <form className="panel form-stack mt-6" onSubmit={submit} aria-busy={pending}>
          <div className="check-in-context">
            <EventPicker state={events} eventId={selected} onSelect={select} disabled={pending} />
            {counts.data && <p className="check-in-count" role="status">
              {counts.data.checkedIn} / {counts.data.registered} checked in
            </p>}
          </div>
          {counts.loading && <p className="field-hint" role="status">Loading check-in count…</p>}
          {counts.error && <ErrorNotice retry={counts.retry}>{counts.error.message}</ErrorNotice>}
          {selected && <section className="scan-station" aria-labelledby="scan-station-heading">
            <h2 className="text-xl" id="scan-station-heading">Scan a QR ticket</h2>
            <CameraScanner key={selected} disabled={pending || Boolean(cooldown.seconds)} onScan={(value) => checkTicket(value, true)} />
          </section>}
          {error && <ErrorNotice>{error}</ErrorNotice>}
          <CooldownNotice seconds={cooldown.seconds} message="Too many check-in requests." />
          {result && <CheckInResult value={result} />}
          {events.data?.events.length > 0 && (
            <div className="check-in-manual">
              <Field id="check-in-code" label="Ticket code">
                {(control) => (
                  <input {...control} ref={codeInput} value={code} onChange={(event) => setCode(event.target.value)}
                    autoCapitalize="characters" spellCheck={false} autoComplete="off" required disabled={!selected} readOnly={pending} />
                )}
              </Field>
              <button className="button" disabled={pending || Boolean(cooldown.seconds) || !selected || !code.trim()}>
                <ScanLine size={17} aria-hidden="true" /> {pending ? 'Checking ticket…' : 'Check in'}
              </button>
            </div>
          )}
          {undoTicket && (
            <button type="button" className="button button-secondary self-start" onClick={() => setUndoing(true)}>Undo check-in</button>
          )}
        </form>
        {undoing && <ConfirmDialog
          title="Undo this check-in?" description="This ticket will return to Confirmed and can be checked in again."
          label="Undo check-in" onClose={() => setUndoing(false)}
          onConfirm={async () => {
            await request('/staff/events/' + encodeURIComponent(selected) + '/undo-check-in', {
              user, data: undoTicket,
            });
            setUndoTicket(null);
            setResult(null);
            notify('success', 'Check-in undone.', ['The ticket can be checked in again.']);
            counts.retry();
          }}
        />}
      </div>
    </section>
  );
}
