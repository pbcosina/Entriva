import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { formatCompactDate } from '../services/dates.js';
import { logout, useStaffSession } from '../services/staffSession.jsx';
import { EmptyNotice, ErrorNotice, Field, LoadingNotice } from './ui.jsx';

export function SignOutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    setError('');
    setPending(true);
    try {
      await logout();
    } catch {
      setError('Could not sign out. Try again.');
    } finally {
      setPending(false);
    }
  }
  return (
    <div>
      <button className="button button-secondary" type="button" disabled={pending} onClick={submit}>
        <LogOut size={16} aria-hidden="true" /> {pending ? 'Signing out…' : 'Sign out'}
      </button>
      {error && <ErrorNotice>{error}</ErrorNotice>}
    </div>
  );
}

export function StaffLayout() {
  const { staff, loading, error, user, retry } = useStaffSession();
  const { pathname, search } = useLocation();
  if (loading) return <div className="container-shell"><LoadingNotice>Checking your staff session…</LoadingNotice></div>;
  if (!user || error?.status === 401 || error?.status === 403) {
    return <Navigate to="/staff/sign-in" state={{ from: pathname + search }} replace />;
  }
  if (error) return <div className="container-shell"><ErrorNotice retry={retry}>{error.message}</ErrorNotice></div>;

  return (
    <>
      <div className="staff-bar">
        <div className="container-shell staff-controls">
          <nav aria-label="Staff tools" className="flex flex-wrap items-center gap-2">
            <NavLink className="nav-item" to="/staff/check-in">Check-in</NavLink>
            {staff.role === 'organizer' && <>
              <NavLink className="nav-item" to="/staff/dashboard">Dashboard</NavLink>
              <NavLink className="nav-item" to="/staff/events">Manage events</NavLink>
              <NavLink className="nav-item" to="/staff/attendees">Attendees</NavLink>
              <NavLink className="nav-item" to="/staff/accounts">Staff accounts</NavLink>
              <NavLink className="nav-item" to="/staff/audit">Audit log</NavLink>
            </>}
          </nav>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-muted">{staff.name}</span>
            <SignOutButton />
          </div>
        </div>
      </div>
      <Outlet />
    </>
  );
}

export function OrganizerOnly({ children }) {
  const { staff } = useStaffSession();
  if (staff.role === 'organizer') return children;
  return (
    <section className="container-shell page-section">
      <h1>Organizer access required</h1>
      <p className="page-intro">This staff tool is available to organizers.</p>
      <Link className="button mt-5" to="/staff/check-in">Go to check-in</Link>
    </section>
  );
}

export function EventPicker({ state, eventId, onSelect, disabled = false }) {
  if (state.loading) return <LoadingNotice>Loading events…</LoadingNotice>;
  if (state.error) return <ErrorNotice retry={state.retry}>{state.error.message}</ErrorNotice>;
  if (!state.data) return null;
  if (!state.data.events.length) return <EmptyNotice title="No events available">Events will appear here once they are published.</EmptyNotice>;

  return (
    <Field id="staff-event" label="Event">
      {(control) => (
        <select {...control} value={eventId} onChange={(event) => onSelect(event.target.value)} disabled={disabled}>
          <option value="">Choose an event</option>
          {state.data.events.map((event) => (
            <option key={event.id} value={event.id}>{formatCompactDate(event.startsAt)} · {event.title}</option>
          ))}
        </select>
      )}
    </Field>
  );
}
