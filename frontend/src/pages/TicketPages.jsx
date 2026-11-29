import { useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { EventFacts } from '../components/events.jsx';
import { ErrorNotice, Field } from '../components/ui.jsx';
import { request } from '../services/api.js';

export function TicketLookupPage() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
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
          <Field id="lookup-code" label="Ticket code">
            {(control) => <input {...control} name="ticketCode" autoCapitalize="characters" spellCheck={false} required readOnly={pending} />}
          </Field>
          <Field id="lookup-email" label="Email address">
            {(control) => <input {...control} type="email" name="email" autoComplete="email" required readOnly={pending} />}
          </Field>
          {error && <ErrorNotice>{error}</ErrorNotice>}
          <button className="button self-start" disabled={pending}>{pending ? 'Finding ticket…' : 'Find ticket'}</button>
        </form>
      </div>
    </section>
  );
}

export function TicketPage() {
  const { state } = useLocation();
  const ticket = state?.ticket;
  if (!ticket) return <Navigate to="/find-ticket" replace />;
  return (
    <section className="container-shell page-section">
      <h1>Your ticket</h1>
      <p className="page-intro">Show this QR code when you arrive. Keep your ticket code for later lookup.</p>
      <article className="panel ticket-layout mt-6">
        <div>
          <span className="badge badge-open">{ticket.status === 'checked_in' ? 'Checked in' : 'Confirmed'}</span>
          <h2 className="mt-3">{ticket.event.title}</h2>
          <EventFacts event={ticket.event} />
          <dl className="ticket-holder">
            <dt>Attendee</dt><dd>{ticket.fullName}</dd>
            <dt>Ticket code</dt><dd><code>{ticket.ticketCode}</code></dd>
          </dl>
        </div>
        <div className="ticket-qr">
          <QRCodeCanvas value={ticket.ticketCode} size={224} marginSize={4} level="M" role="img" aria-label="QR code for your ticket" />
        </div>
      </article>
      <Link className="text-link mt-5 inline-block" to="/find-ticket">Find another ticket</Link>
    </section>
  );
}
