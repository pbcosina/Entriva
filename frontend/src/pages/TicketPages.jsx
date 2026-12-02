import { useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { EventFacts, RegistrationBadge } from '../components/events.jsx';
import { ConfirmDialog, ErrorNotice, Field } from '../components/ui.jsx';
import { request } from '../services/api.js';

export function TicketLookupPage() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    const validation = {};
    const code = values.ticketCode.trim();
    const email = values.email.trim();
    if (!code) validation.ticketCode = 'Enter your ticket code.';
    else if (!/^ENT-(?:[0-9A-F]{24}|[0-9A-F]{32})$/.test(code)) validation.ticketCode = 'Copy the complete ticket code, including the ENT- prefix.';
    if (!email) validation.email = 'Enter the email you registered with.';
    else if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) validation.email = 'Enter a valid email address.';
    setFields(validation);
    if (Object.keys(validation).length) {
      if (code && email) setError('Ticket not found');
      return;
    }
    setPending(true);
    try {
      const ticket = await request('/tickets/lookup', { data: values });
      navigate('/ticket', { state: { ticket } });
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="container-shell page-section">
      <div className="narrow-content">
        <h1>Find my ticket</h1>
        <p className="page-intro">Enter the code on your ticket and the email address you registered with.</p>
        <form className="panel form-stack mt-6" onSubmit={submit} noValidate aria-busy={pending}>
          <Field id="lookup-code" label="Ticket code" error={fields.ticketCode}>
            {(control) => <input {...control} name="ticketCode" autoCapitalize="characters" spellCheck={false} required readOnly={pending} />}
          </Field>
          <Field id="lookup-email" label="Email address" error={fields.email}>
            {(control) => <input {...control} type="email" name="email" autoComplete="email" required readOnly={pending} />}
          </Field>
          {error && <ErrorNotice>{error}</ErrorNotice>}
          {error === 'Ticket not found' && <p className="field-hint">Check the full ticket code and use the email from your registration.</p>}
          <button className="button self-start" disabled={pending}>{pending ? 'Finding ticket…' : 'Find ticket'}</button>
        </form>
      </div>
    </section>
  );
}

export function TicketPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const ticket = state?.ticket;
  if (!ticket) return <Navigate to="/find-ticket" replace />;
  const hasQr = ['confirmed', 'checked_in'].includes(ticket.status);
  const canCancel = ['confirmed', 'waitlisted'].includes(ticket.status);
  const description = {
    confirmed: 'Show this QR code when you arrive. Keep your ticket code for later lookup.',
    checked_in: 'You have already checked in for this event.',
    waitlisted: 'You are #' + ticket.waitlistPosition + ' on the waitlist. Use Find my ticket to check for changes.',
    cancelled: 'This registration has been cancelled.',
  };
  return (
    <section className="container-shell page-section">
      <h1>{hasQr ? 'Your ticket' : 'Your registration'}</h1>
      <p className="page-intro">{description[ticket.status]}</p>
      <article className={'panel mt-6 ' + (hasQr ? 'ticket-layout' : 'max-w-lg')}>
        <div>
          <RegistrationBadge status={ticket.status} />
          <h2 className="mt-3">{ticket.event.title}</h2>
          <EventFacts event={ticket.event} />
          <dl className="ticket-holder">
            <dt>Attendee</dt><dd>{ticket.fullName}</dd>
            <dt>Ticket code</dt><dd><code>{ticket.ticketCode}</code></dd>
          </dl>
        </div>
        {hasQr && <div className="ticket-qr">
          <QRCodeCanvas value={ticket.ticketCode} size={224} marginSize={4} level="M" role="img" aria-label="QR code for your ticket" />
        </div>}
      </article>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <Link className="text-link" to="/find-ticket">{ticket.status === 'waitlisted' ? 'Check current status' : 'Find another ticket'}</Link>
        {canCancel && <button type="button" className="button button-secondary" onClick={() => setConfirming(true)}>Cancel registration</button>}
      </div>
      {confirming && <ConfirmDialog
        title="Cancel your registration?" description="Enter the email used to register and confirm the cancellation."
        danger label="Cancel registration" onClose={() => setConfirming(false)}
        onConfirm={async ({ email }) => {
          const cancelled = await request('/tickets/cancel', { data: { ticketCode: ticket.ticketCode, email } });
          navigate('/ticket', { replace: true, state: { ticket: cancelled } });
        }}
      >
        <Field id="cancel-email" label="Registration email">
          {(control) => <input {...control} type="email" name="email" autoComplete="email" required />}
        </Field>
      </ConfirmDialog>}
    </section>
  );
}
