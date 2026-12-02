import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Availability, EventCard, EventFacts } from '../components/events.jsx';
import { pageRows, Pagination, usePagination } from '../components/Pagination.jsx';
import { EmptyNotice, ErrorNotice, LoadingNotice } from '../components/ui.jsx';
import { useResource } from '../services/useResource.js';

export function EventsPage() {
  const { data, error, loading, retry } = useResource('/events');
  const pagination = usePagination(data?.events.length || 0, 12);
  return (
    <section className="container-shell page-section">
      <header className="public-heading">
        <h1>Upcoming events</h1>
        <p>Find a free event in Cebu and reserve your spot. Times are shown in Cebu time.</p>
      </header>
      {loading && <LoadingNotice>Loading upcoming events…</LoadingNotice>}
      {error && <ErrorNotice retry={retry}>{error.message}</ErrorNotice>}
      {data && (data.events.length ? (
        <>
          <div className="event-index" aria-label="Upcoming events">{pageRows(data.events, pagination).map((event) => <EventCard key={event.id} event={event} />)}</div>
          <Pagination {...pagination} changeSize={undefined} label="Upcoming events" />
        </>
      ) : <EmptyNotice title="No upcoming events">Check back for new events in Cebu.</EmptyNotice>)}
    </section>
  );
}

export function EventPage() {
  const { eventId } = useParams();
  const { data: event, error, loading, retry } = useResource('/events/' + encodeURIComponent(eventId));
  return (
    <section className="container-shell page-section">
      <Link className="back-link" to="/events"><ArrowLeft size={17} aria-hidden="true" /> All events</Link>
      {loading && <LoadingNotice>Loading event…</LoadingNotice>}
      {error && <ErrorNotice retry={error.status === 404 ? undefined : retry}>{error.message}</ErrorNotice>}
      {event && (
        <div className="event-detail public-event-detail">
          <div className="event-story">
            <Availability value={event.availability} />
            <h1>{event.title}</h1>
            <p className="event-description">{event.description}</p>
          </div>
          <aside className="panel fact-panel">
            <h2 className="text-xl">Event details</h2>
            <EventFacts event={event} showSpots />
            {event.availability === 'open' ? (
              <Link className="button mt-5 w-full" to="register">Register <ArrowRight size={17} aria-hidden="true" /></Link>
            ) : (
              <>
                <button className="button mt-5 w-full" disabled>Register</button>
                <p className="field-hint mt-2">
                  {event.availability === 'full' ? 'This event has no spots left.' : 'Registration has closed.'}
                </p>
                {event.availability === 'full' && <Link className="button button-secondary mt-4 w-full" to="waitlist">Join waitlist</Link>}
              </>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
