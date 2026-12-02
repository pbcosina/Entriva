import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { pageRows, Pagination, usePagination } from '../components/Pagination.jsx';
import { useToast } from '../components/Toast.jsx';
import { ConfirmDialog, EmptyNotice, ErrorNotice, Field, LoadingNotice } from '../components/ui.jsx';
import { request } from '../services/api.js';
import { useStaffSession } from '../services/staffSession.jsx';
import { useResource } from '../services/useResource.js';

const endpoint = '/staff/manage/accounts';
const roles = { organizer: 'Organizer', door_staff: 'Door staff' };
const statuses = { active: 'Active', inactive: 'Inactive' };

function StaffForm({ user, onCreated }) {
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setError(null);
    setPending(true);
    try {
      const account = await request(endpoint, { user, data });
      form.reset();
      onCreated(account);
    } catch (failure) {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  const fields = [
    { id: 'name', label: 'Full name', maxLength: 100, autoComplete: 'off' },
    { id: 'username', label: 'Username', maxLength: 40, autoComplete: 'off', autoCapitalize: 'none' },
    { id: 'password', label: 'Temporary password', type: 'password', autoComplete: 'new-password', hint: 'Use at least 16 characters and share it privately.' },
  ];
  return (
    <form className="form-stack max-w-xl" onSubmit={submit} aria-busy={pending}>
      {fields.map(({ id, label, hint, ...input }) => (
        <Field key={id} id={'create-staff-' + id} label={label} hint={hint} error={error?.fields?.[id]}>
          {(control) => <input {...control} {...input} name={id} required readOnly={pending} />}
        </Field>
      ))}
      <Field id="create-staff-role" label="Role" error={error?.fields?.role}>
        {(control) => <select {...control} name="role" defaultValue="door_staff" disabled={pending}>
          {Object.entries(roles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>}
      </Field>
      {error && <ErrorNotice>{error.message}</ErrorNotice>}
      <button className="button self-start" disabled={pending}>{pending ? 'Creating…' : 'Create account'}</button>
    </form>
  );
}

function StaffAccount({ account, isSelf, onEdit }) {
  const [role, setRole] = useState(account.role);
  const [status, setStatus] = useState(account.status);
  return (
    <article className="panel grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)_minmax(0,0.7fr)_auto] md:items-end">
      <div>
        <h3 className="wrap-anywhere">{account.name}{isSelf && <span className="ml-2 text-xs text-muted">(you)</span>}</h3>
        <p className="text-sm text-muted wrap-anywhere">{account.username}</p>
        <p className="text-sm text-muted">{roles[account.role]} · {statuses[account.status]}</p>
      </div>
      <Field id={'role-' + account.uid} label="Role">
        {(control) => <select {...control} value={role} onChange={(event) => setRole(event.target.value)}>
          {Object.entries(roles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>}
      </Field>
      <Field id={'status-' + account.uid} label="Account status">
        {(control) => <select {...control} value={status} onChange={(event) => setStatus(event.target.value)}>
          {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>}
      </Field>
      <button className="button button-secondary justify-self-start" type="button" disabled={role === account.role && status === account.status}
        onClick={() => onEdit({ account, role, status })}>Review changes</button>
    </article>
  );
}

export function StaffAccountsPage() {
  const session = useStaffSession();
  const notify = useToast();
  const { user, staff } = session;
  const accounts = useResource(endpoint, user);
  const pagination = usePagination(accounts.data?.accounts.length || 0);
  const [edit, setEdit] = useState(null);
  return (
    <section className="container-shell page-section">
      <h1>Staff accounts</h1>
      <p className="page-intro">Create staff sign-ins and control who can access check-in and organizer tools.</p>
      <details className="staff-disclosure mt-6">
        <summary>Create staff account <ChevronDown size={18} aria-hidden="true" /></summary>
        <div className="staff-disclosure-content">
          <StaffForm user={user} onCreated={(account) => {
            notify('success', 'Account created for ' + account.username + '.');
            accounts.retry();
          }} />
        </div>
      </details>
      <h2 className="mt-8">Existing accounts</h2>
      {accounts.loading && <LoadingNotice>Loading staff accounts…</LoadingNotice>}
      {accounts.error && <ErrorNotice retry={accounts.retry}>{accounts.error.message}</ErrorNotice>}
      {accounts.data && (accounts.data.accounts.length ? (
        <>
          <div className="mt-4 grid gap-3">
            {pageRows(accounts.data.accounts, pagination).map((account) => <StaffAccount key={[account.uid, account.role, account.status].join(':')}
              account={account} isSelf={staff.uid === account.uid} onEdit={setEdit} />)}
          </div>
          <Pagination {...pagination} label="Staff accounts" />
        </>
      ) : <EmptyNotice title="No staff accounts">Created accounts appear here.</EmptyNotice>)}
      {edit && <ConfirmDialog title="Change staff access?" label="Save access"
        description={edit.account.username + ' will have the ' + roles[edit.role] + ' role and ' + statuses[edit.status].toLowerCase() + ' status.'}
        onClose={() => setEdit(null)}
        onConfirm={async () => {
          await request(endpoint + '/' + encodeURIComponent(edit.account.uid), {
            user, method: 'PUT', data: { role: edit.role, status: edit.status },
          });
          notify('success', 'Staff access updated.');
          accounts.retry();
          if (edit.account.uid === staff.uid) session.retry();
        }}
      />}
    </section>
  );
}
