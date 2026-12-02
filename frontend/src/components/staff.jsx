import { useState } from 'react';
import { BookOpen, CalendarDays, ChevronDown, LayoutDashboard, LogOut, ScanLine, UserRoundCog, Users } from 'lucide-react';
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
  const [expanded, setExpanded] = useState(false);
  if (loading) return <div className="container-shell"><LoadingNotice>Checking your staff session…</LoadingNotice></div>;
  if (!user || error?.status === 401 || error?.status === 403) {
    return <Navigate to="/staff/sign-in" state={{ from: pathname + search }} replace />;
  }
  if (error) return <div className="container-shell"><ErrorNotice retry={retry}>{error.message}</ErrorNotice></div>;

  const links = [
    ['check-in', 'Check-in', ScanLine],
    ...(staff.role === 'organizer' ? [
      ['dashboard', 'Dashboard', LayoutDashboard], ['events', 'Manage events', CalendarDays],
      ['attendees', 'Attendees', Users], ['accounts', 'Staff accounts', UserRoundCog], ['audit', 'Audit log', BookOpen],
    ] : []),
  ];
  const active = links.find(([path]) => pathname === '/staff/' + path || pathname.startsWith('/staff/' + path + '/'));

  return (
    <div className="workspace">
      <aside className="staff-rail">
        <p className="rail-heading">Staff workspace</p>
        <button className="rail-toggle" type="button" aria-label={'Staff tools, ' + (active?.[1] || 'workspace')}
          aria-expanded={expanded} aria-controls="staff-resources" onClick={() => setExpanded((value) => !value)}>
          <span>{active?.[1] || 'Staff workspace'}</span><ChevronDown size={18} aria-hidden="true" />
        </button>
        <div id="staff-resources" className="rail-body" data-expanded={expanded}>
          <nav aria-label="Staff tools" className="rail-nav">
            {links.map(([path, name, Icon]) => <NavLink key={path} className="rail-link" to={'/staff/' + path} onClick={() => setExpanded(false)}>
              <Icon size={18} aria-hidden="true" /> {name}
            </NavLink>)}
          </nav>
          <div className="rail-profile">
            <div><span>{staff.name}</span><small>{staff.role === 'organizer' ? 'Organizer' : 'Door staff'}</small></div>
            <SignOutButton />
          </div>
        </div>
      </aside>
      <div className="workspace-content"><Outlet /></div>
    </div>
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
