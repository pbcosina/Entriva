import { CircleAlert, LoaderCircle } from 'lucide-react';

export function Field({ id, label, error, hint, children }) {
  const control = {
    id,
    className: 'field-control',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? id + '-error' : hint ? id + '-hint' : undefined,
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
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

export function EmptyNotice({ title, children }) {
  return <div className="empty-notice"><h2>{title}</h2><p>{children}</p></div>;
}
