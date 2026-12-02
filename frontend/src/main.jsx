import { useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, matchPath, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ArrowUpRight, Ticket } from 'lucide-react';
import { OrganizerOnly, StaffLayout } from './components/staff.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { PageContent } from './components/ui.jsx';
import { AttendeesPage } from './pages/AttendeesPage.jsx';
import { AuditPage } from './pages/AuditPage.jsx';
import { StaffAccountsPage } from './pages/StaffAccountsPage.jsx';
import { CheckInPage } from './pages/CheckInPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { EventPage, EventsPage } from './pages/EventsPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { EventEditorPage, ManageEventsPage } from './pages/ManageEventsPage.jsx';
import { RegistrationPage } from './pages/RegistrationPage.jsx';
import { StaffSignInPage } from './pages/StaffSignInPage.jsx';
import { TicketLookupPage, TicketPage } from './pages/TicketPages.jsx';
import { StaffSession } from './services/staffSession.jsx';
import './styles.css';

function PageMain({ children }) {
  return <main id="main" tabIndex={-1}><PageContent>{children ?? <Outlet />}</PageContent></main>;
}

function App() {
  const { pathname } = useLocation();
  const inWorkspace = matchPath({ path: '/staff', end: false }, pathname) && !matchPath('/staff/sign-in', pathname);
  const previousPath = useRef(pathname);
  useLayoutEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    const main = document.getElementById('main');
    if (main) main.scrollTop = 0;
    window.scrollTo(0, 0);
    main?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className={inWorkspace ? 'app-shell app-shell-workspace' : 'app-shell'}>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className={'site-header' + (inWorkspace ? ' workspace-header' : '')}>
        <div className="container-shell header-inner">
          <Link className="brand" to="/" aria-label="Entriva home">
            <span className="brand-mark"><Ticket size={20} aria-hidden="true" /></span>
            Entriva
          </Link>
          {inWorkspace ? <Link className="editorial-link" to="/events">Public events <ArrowUpRight size={16} aria-hidden="true" /></Link> :
          <nav aria-label="Main navigation" className="main-nav">
            <NavLink className="nav-item" to="/events">Events</NavLink>
            <NavLink className="nav-item" to="/find-ticket">Find my ticket</NavLink>
            <NavLink className="nav-item staff-entry" to="/staff/sign-in">Staff sign-in <ArrowUpRight size={15} aria-hidden="true" /></NavLink>
          </nav>}
        </div>
      </header>
      <div className="app-route">
        <Routes>
          <Route element={<PageMain />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:eventId" element={<EventPage />} />
            <Route path="/events/:eventId/register" element={<RegistrationPage />} />
            <Route path="/events/:eventId/waitlist" element={<RegistrationPage waiting />} />
            <Route path="/find-ticket" element={<TicketLookupPage />} />
            <Route path="/ticket" element={<TicketPage />} />
          </Route>
          <Route path="/staff" element={<StaffSession />}>
            <Route path="sign-in" element={<PageMain><StaffSignInPage /></PageMain>} />
            <Route element={<StaffLayout />}>
              <Route index element={<Navigate to="check-in" replace />} />
              <Route path="check-in" element={<CheckInPage />} />
              <Route path="attendees" element={<OrganizerOnly><AttendeesPage /></OrganizerOnly>} />
              <Route path="dashboard" element={<OrganizerOnly><DashboardPage /></OrganizerOnly>} />
              <Route path="accounts" element={<OrganizerOnly><StaffAccountsPage /></OrganizerOnly>} />
              <Route path="audit" element={<OrganizerOnly><AuditPage /></OrganizerOnly>} />
              <Route path="events" element={<OrganizerOnly><ManageEventsPage /></OrganizerOnly>} />
              <Route path="events/new" element={<OrganizerOnly><EventEditorPage /></OrganizerOnly>} />
              <Route path="events/:eventId/edit" element={<OrganizerOnly><EventEditorPage /></OrganizerOnly>} />
            </Route>
          </Route>
          <Route path="*" element={<PageMain>
            <section className="container-shell page-section">
              <h1>Page not found</h1>
              <p className="mt-3 text-muted">Check the address or return to the home page.</p>
              <Link className="button mt-6" to="/">Back to Entriva</Link>
            </section>
          </PageMain>} />
        </Routes>
      </div>
      {!inWorkspace && <footer className="site-footer">
        <div className="container-shell footer-inner">
          <Link to="/" className="footer-wordmark">Entriva</Link>
          <p>Free events and tickets in Cebu.</p>
          <Link className="editorial-link" to="/events">Browse events <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      </footer>}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<BrowserRouter><ToastProvider><App /></ToastProvider></BrowserRouter>);
