import { ArrowRight, CalendarDays, ScanLine, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';

const steps = [
  { Icon: CalendarDays, title: 'Choose an event', text: 'Find a date that works for you and reserve your spot.' },
  { Icon: Ticket, title: 'Keep your ticket handy', text: 'Your digital ticket has a QR code you can show on your phone.' },
  { Icon: ScanLine, title: 'Show it at the door', text: 'Event staff use your ticket to check you in.' },
];

export function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="container-shell hero-copy">
          <h1>From sign-up<br />to check-in.</h1>
          <p>Register for an event, keep your QR ticket on your phone, and show it when you arrive.</p>
          <div className="flex flex-wrap gap-3">
            <Link className="button" to="/events">Browse events <ArrowRight size={17} aria-hidden="true" /></Link>
            <Link className="button button-secondary" to="/find-ticket">Find my ticket</Link>
          </div>
        </div>
      </section>
      <section className="container-shell page-section" id="how-it-works">
        <h2>Your event ticket</h2>
        <ol className="step-list">
          {steps.map(({ Icon, title, text }) => (
            <li key={title}>
              <Icon size={24} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
