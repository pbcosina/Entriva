import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { SignOutButton } from '../components/staff.jsx';
import { ErrorNotice, Field, LoadingNotice } from '../components/ui.jsx';
import { login, useStaffSession } from '../services/staffSession.jsx';

export function StaffSignInPage() {
  const { staff, user, loading, error: sessionError } = useStaffSession();
  const { state } = useLocation();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [visible, setVisible] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setError('');
    const username = data.get('username').trim();
    const password = data.get('password');
    const nextFields = {};
    if (!username) nextFields.username = 'Enter your staff username.';
    else if (!/^[a-z0-9][a-z0-9._-]{0,39}$/i.test(username)) nextFields.username = 'Use your staff username, such as organizer or door.';
    if (!password) nextFields.password = 'Enter your password.';
    setFields(nextFields);
    const firstError = Object.keys(nextFields)[0];
    if (firstError) {
      requestAnimationFrame(() => form.elements.namedItem(firstError)?.focus());
      return;
    }
    setPending(true);
    try {
      await login(username, password);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  if (staff) return <Navigate to={state?.from?.startsWith('/staff/') ? state.from : '/staff/check-in'} replace />;
  return (
    <section className="container-shell page-section">
      <div className="workflow">
        <div className="workflow-copy">
          <h1>Staff sign-in</h1>
          <p className="page-intro">Sign in to check in attendees and access your staff tools.</p>
          <Link className="editorial-link mt-4" to="/events">Browse public events</Link>
        </div>
        <div>
          {loading ? <LoadingNotice>Checking your session…</LoadingNotice> : (
            <>
              {sessionError && <ErrorNotice>{sessionError.message}</ErrorNotice>}
              {user ? <SignOutButton /> : (
                <form className="workflow-form" onSubmit={submit} aria-busy={pending} noValidate>
                  <Field id="staff-username" label="Username" error={fields.username}>
                    {(control) => <input {...control} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required readOnly={pending} />}
                  </Field>
                  <Field id="staff-password" label="Password" error={fields.password}>
                    {(control) => (
                      <div className="relative">
                        <input {...control} className={control.className + ' pr-12'} type={visible ? 'text' : 'password'} name="password" autoComplete="current-password" required readOnly={pending} />
                        <button className="password-toggle" type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-controls={control.id} onClick={() => setVisible(!visible)}>
                          {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                        </button>
                      </div>
                    )}
                  </Field>
                  {error && <ErrorNotice>{error}</ErrorNotice>}
                  <button className="button self-start" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
