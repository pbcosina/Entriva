import { ArrowRight, ArrowUpRight, CalendarDays, ScanLine, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FadeContent } from '../components/FadeContent.jsx';

const steps = [
  [CalendarDays, 'Find an event', 'See what’s coming up in Cebu. Register for a free event or join its waitlist.'],
  [Ticket, 'Keep your ticket', 'Save your QR ticket to your phone or find it again with your ticket code and email.'],
  [ScanLine, 'Show up', 'Present your QR code at the door and staff will check you in.'],
];

export function HomePage() {
  return (
    <>
      <section className="container-shell cover">
        <div className="cover-copy">
          <h1>Good things<br />happen <em>in Cebu.</em></h1>
          <p>Discover free events, reserve your spot, and walk in with a ticket on your phone.</p>
          <div className="cover-actions">
            <Link className="button" to="/events">Browse events <ArrowUpRight size={18} aria-hidden="true" /></Link>
            <Link className="editorial-link" to="/find-ticket">Find my ticket <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
        </div>
        <figure className="cover-image">
          <FadeContent className="cover-image-media">
            <img src="/cebu-gathering.jpg" alt="" width="1260" height="945" fetchPriority="high" />
          </FadeContent>
        </figure>
      </section>
      <section className="home-guide" id="how-it-works">
        <div className="container-shell home-guide-inner">
          <h2>From sign-up<br />to check-in.</h2>
          <ol className="guide-steps">
            {steps.map(([Icon, title, text]) => (
              <li key={title}>
                <Icon size={22} aria-hidden="true" />
                <div><h3>{title}</h3><p>{text}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
