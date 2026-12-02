import { useRef, useState } from 'react';
import { Copy, Download, Ticket } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { EventFacts, RegistrationBadge } from '../components/events.jsx';
import { useToast } from '../components/Toast.jsx';
import { optionEntries, SelectControl } from '../components/Pickers.jsx';
import { ConfirmDialog, CooldownNotice, ErrorNotice, Field } from '../components/ui.jsx';
import { request } from '../services/api.js';
import { copyTicketCode, downloadTicket, ticketHasQr } from '../services/ticketExport.js';
import { useCooldown } from '../services/useCooldown.js';

const ticketRateLimit = { scope: 'ticket-requests', message: 'Too many ticket requests.' };

export function TicketLookupPage() {
  const cooldown = useCooldown(ticketRateLimit.scope);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    if (pending || cooldown.blocked()) return;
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
      if (!cooldown.handle(error)) setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="container-shell page-section">
      <div className="workflow">
        <div className="workflow-copy">
          <h1>Find my ticket</h1>
          <p className="page-intro">Enter the code on your ticket and the email address you registered with.</p>
        </div>
        <form className="workflow-form" onSubmit={submit} noValidate aria-busy={pending}>
          <Field id="lookup-code" label="Ticket code" error={fields.ticketCode}>
            {(control) => <input {...control} name="ticketCode" autoCapitalize="characters" spellCheck={false} required readOnly={pending} />}
          </Field>
          <Field id="lookup-email" label="Email address" error={fields.email}>
            {(control) => <input {...control} type="email" name="email" autoComplete="email" required readOnly={pending} />}
          </Field>
          {error && <ErrorNotice>{error}</ErrorNotice>}
          {error === 'Ticket not found' && <p className="field-hint">Check the full ticket code and use the email from your registration.</p>}
          <CooldownNotice seconds={cooldown.seconds} message={ticketRateLimit.message} />
          <button className="button self-start" disabled={pending || Boolean(cooldown.seconds)}>{pending ? 'Finding ticket…' : 'Find ticket'}</button>
        </form>
      </div>
    </section>
  );
}

export function TicketPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const notify = useToast();
  const [confirming, setConfirming] = useState(false);
  const [format, setFormat] = useState('png');
  const [downloading, setDownloading] = useState(false);
  const qr = useRef(null);
  const code = useRef(null);
  const ticket = state?.ticket;
  if (!ticket) return <Navigate to="/find-ticket" replace />;
  const hasQr = ticketHasQr(ticket);
  const canCancel = ['confirmed', 'waitlisted'].includes(ticket.status);
  const description = {
    confirmed: 'Show this QR code when you arrive. Keep your ticket code for later lookup.',
    checked_in: 'You have already checked in for this event.',
    waitlisted: 'You are #' + ticket.waitlistPosition + ' on the waitlist. Use Find my ticket to check for changes.',
    cancelled: 'This registration has been cancelled.',
  };

  async function copy() {
    try {
      await copyTicketCode(ticket.ticketCode);
      notify('success', 'Ticket code copied.');
    } catch {
      if (!code.current) return;
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(code.current);
      selection?.removeAllRanges();
      selection?.addRange(range);
      notify('error', 'Could not copy the ticket code. Select and copy it manually.');
    }
  }

  async function download() {
    setDownloading(true);
    try {
      await downloadTicket(ticket, format, qr.current);
      notify('info', format.toUpperCase() + ' ticket download started.');
    } catch {
      notify('error', 'Could not download your ticket. Try again.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section className="container-shell page-section max-sm:py-7">
      <header className="public-heading">
        <h1>{hasQr ? 'Your ticket' : 'Your registration'}</h1>
        <p>{description[ticket.status]}</p>
      </header>
      <div className="ticket-desk">
        <article className="ticket-pass">
          <div className="ticket-topline">
            <span><Ticket size={18} aria-hidden="true" /> Entriva</span><RegistrationBadge status={ticket.status} />
          </div>
          <div className={hasQr ? 'ticket-layout' : 'ticket-layout ticket-layout-no-qr'}>
            <div className="min-w-0">
              <h2 className="mt-3 wrap-anywhere">{ticket.event.title}</h2>
              <EventFacts event={ticket.event} />
              <dl className="ticket-holder">
                <dt>Attendee</dt><dd>{ticket.fullName}</dd>
                <dt>Ticket code</dt><dd className="ticket-code">
                  <code ref={code}>{ticket.ticketCode}</code>
                  <button type="button" className="button button-secondary" aria-label="Copy ticket code" title="Copy ticket code" onClick={copy}>
                    <Copy size={17} aria-hidden="true" />
                  </button>
                </dd>
              </dl>
            </div>
            {hasQr && <div className="ticket-qr">
              <QRCodeCanvas ref={qr} value={ticket.ticketCode} size={224} marginSize={4} level="M" role="img" aria-label="QR code for your ticket" />
            </div>}
          </div>
        </article>
        <aside className="panel ticket-tools">
          <h2 className="text-xl">Save a copy</h2>
          <Field id="ticket-format" label="File format">
              {(control) => <SelectControl control={control} options={optionEntries({ png: 'PNG image', pdf: 'PDF document' })}
                value={format} disabled={downloading} onChange={setFormat} />}
          </Field>
          <button type="button" className="button" disabled={downloading} onClick={download}>
            <Download size={17} aria-hidden="true" /> {downloading ? 'Preparing ticket…' : 'Download ticket'}
          </button>
          <div className="ticket-secondary">
            <Link className="editorial-link text-sm" to="/find-ticket">{ticket.status === 'waitlisted' ? 'Check current status' : 'Find another ticket'}</Link>
            {canCancel && <button type="button" className="text-link min-h-11 text-left text-sm text-negative" onClick={() => setConfirming(true)}>Cancel registration</button>}
          </div>
        </aside>
      </div>
      {confirming && <ConfirmDialog
        title="Cancel your registration?" description="Enter the email used to register and confirm the cancellation."
        danger rateLimit={ticketRateLimit} label="Cancel registration" onClose={() => setConfirming(false)}
        onConfirm={async ({ email }) => {
          const cancelled = await request('/tickets/cancel', { data: { ticketCode: ticket.ticketCode, email } });
          notify('success', 'Registration cancelled.');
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
