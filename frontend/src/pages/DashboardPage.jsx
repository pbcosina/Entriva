import { Link } from 'react-router-dom';
import { EventFacts } from '../components/events.jsx';
import { pageRows, Pagination, usePagination } from '../components/Pagination.jsx';
import { EmptyNotice, ErrorNotice, LoadingNotice } from '../components/ui.jsx';
import { useStaffSession } from '../services/staffSession.jsx';
import { useResource } from '../services/useResource.js';

function EventSummary({ event }) {
  const metrics = [
    ['Capacity', event.capacity], ['Confirmed', event.confirmed], ['Waitlisted', event.waitlisted],
    ['Cancelled', event.cancelled], ['Checked in', event.checkedIn],
  ];
  if (event.noShows !== null) metrics.push(['No-shows', event.noShows]);
  return (
    <article className="panel">
      <h2 className="text-xl wrap-anywhere">{event.title}</h2>
      <EventFacts event={event} />
      <dl className="dashboard-metrics">
        {metrics.map(([metric, value]) => <div key={metric}><dt>{metric}</dt><dd>{value}</dd></div>)}
      </dl>
      <Link className="text-link mt-4 inline-block text-brand" to={'/staff/attendees?event=' + event.id}>View attendees</Link>
    </article>
  );
}

export function DashboardPage() {
  const { user } = useStaffSession();
  const { data, error, loading, retry } = useResource('/staff/dashboard', user);
  const pagination = usePagination(data?.events.length || 0);
  return (
    <section className="container-shell page-section">
      <h1>Staff dashboard</h1>
      <p className="page-intro">Registration and check-in totals for upcoming and ongoing events.</p>
      {loading && <LoadingNotice>Loading the dashboard…</LoadingNotice>}
      {error && <ErrorNotice retry={retry}>{error.message}</ErrorNotice>}
      {data && (data.events.length ? (
        <>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {pageRows(data.events, pagination).map((event) => <EventSummary key={event.id} event={event} />)}
          </div>
          <Pagination {...pagination} changeSize={undefined} label="Dashboard events" />
        </>
      ) : <EmptyNotice title="No upcoming or ongoing events">Published and closed events appear here until they end.</EmptyNotice>)}
    </section>
  );
}
