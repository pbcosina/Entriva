import { Suspense, useEffect, useId, useRef, useState } from 'react';
import { CircleAlert, LoaderCircle } from 'lucide-react';
import { formatCountdown } from '../services/retryAfter.js';
import { useCooldown } from '../services/useCooldown.js';

export function Field({ id, label, error, hint, children }) {
  const control = {
    id,
    className: 'field-control',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? id + '-error' : hint ? id + '-hint' : undefined,
  };
  return (
    <div className="field">
      <label id={id + '-label'} htmlFor={id} onClick={(event) => {
        if (!event.currentTarget.control) document.getElementById(id)?.querySelector('[role="spinbutton"]')?.focus();
      }}>{label}</label>
      {children(control)}
      {error && <p className="field-error" id={id + '-error'}>{error}</p>}
      {hint && !error && <p className="field-hint" id={id + '-hint'}>{hint}</p>}
    </div>
  );
}

export function ErrorNotice({ children, retry }) {
  return (
    <div className="status status-error my-4 flex flex-wrap items-center gap-x-3 gap-y-2" role="alert">
      <CircleAlert size={17} aria-hidden="true" />
      <span>{children}</span>
      {retry && <button className="text-link" type="button" onClick={retry}>Try again</button>}
    </div>
  );
}

export function LoadingNotice({ children }) {
  return (
    <p className="my-5 flex items-center gap-2 text-sm text-muted" role="status">
      <LoaderCircle size={17} className="motion-safe:animate-spin" aria-hidden="true" />
      {children}
    </p>
  );
}

export function PageContent({ children }) {
  return <Suspense fallback={<div className="container-shell"><LoadingNotice>Loading controls…</LoadingNotice></div>}>
    {children}
  </Suspense>;
}

export function EmptyNotice({ title, children }) {
  return <div className="empty-notice"><h2>{title}</h2><p>{children}</p></div>;
}

export function RecordCell({ label, heading = false, children }) {
  const Cell = heading ? 'th' : 'td';
  return <Cell scope={heading ? 'row' : undefined} role={heading ? 'rowheader' : 'cell'} className={heading ? 'record-name' : undefined}>
    <span className="record-label" aria-hidden="true">{label}</span>
    <div className="min-w-0 wrap-anywhere">{children}</div>
  </Cell>;
}

export function CooldownNotice({ seconds, message }) {
  if (!seconds) return null;
  return <p className="status status-warning flex flex-wrap gap-x-1">
    <span role="status" className="sr-only">{message} Please try again when the countdown ends.</span>
    <span aria-hidden="true">{message} Please try again in</span>
    <span role="timer" aria-live="off" aria-label="Time remaining" className="tabular-nums">{formatCountdown(seconds)}.</span>
  </p>;
}

export function ConfirmDialog({ title, description, label, onConfirm, onClose, children, danger = false, rateLimit }) {
  const dialog = useRef(null);
  const heading = useId();
  const details = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const cooldown = useCooldown(rateLimit?.scope);

  useEffect(() => {
    const trigger = document.activeElement;
    const element = dialog.current;
    element.showModal();
    return () => {
      element.close();
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (pending || (rateLimit && cooldown.blocked())) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setError('');
    try {
      await onConfirm(data);
      onClose();
    } catch (failure) {
      if (!rateLimit || !cooldown.handle(failure)) setError(failure.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby={heading} aria-describedby={details} onCancel={(event) => {
      event.preventDefault();
      if (!pending) onClose();
    }}>
      <h2 id={heading} className="text-xl">{title}</h2>
      <p id={details} className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
      <form className="form-stack mt-4" onSubmit={submit} aria-busy={pending}>
        {children}
        {rateLimit && <CooldownNotice seconds={cooldown.seconds} message={rateLimit.message} />}
        {error && <ErrorNotice>{error}</ErrorNotice>}
        <div className="flex flex-wrap justify-end gap-2">
          <button autoFocus className="button button-secondary" type="button" disabled={pending} onClick={onClose}>Go back</button>
          <button className={'button' + (danger ? ' button-danger' : '')} disabled={pending || Boolean(rateLimit && cooldown.seconds)}>
            {pending ? 'Working…' : label}
          </button>
        </div>
      </form>
    </dialog>
  );
}
