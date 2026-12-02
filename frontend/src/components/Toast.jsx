import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';

const ToastContext = createContext(null);
const icons = { success: CircleCheck, error: CircleAlert, warning: TriangleAlert, info: Info };
const durations = { success: 5000, error: 10000, warning: 10000, info: 5000 };

export function useToast() {
  return useContext(ToastContext);
}

function Toast({ toast, dismiss }) {
  const { id, tone, message, details } = toast;
  const Icon = icons[tone];
  const remaining = useRef(durations[tone]);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;

  useEffect(() => {
    if (paused) return;
    const started = performance.now();
    const timer = setTimeout(() => dismiss(id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - started));
    };
  }, [id, paused, dismiss]);

  return (
    <li className={'toast toast-' + tone} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}>
      <Icon className="toast-icon" size={19} aria-hidden="true" />
      <div className="min-w-0 self-center">
        <p className="wrap-anywhere font-semibold">{message}</p>
        {details.length === 1 && <p className="mt-1 wrap-anywhere">{details[0]}</p>}
        {details.length > 1 && <ul className="toast-details" aria-label="Notification details" tabIndex={details.length > 3 ? 0 : undefined}>
          {details.map((detail, index) => <li key={index} className="wrap-anywhere">{detail}</li>)}
        </ul>}
      </div>
      <button className="toast-dismiss" type="button" aria-label={'Dismiss notification: ' + message} title="Dismiss"
        onClick={(event) => {
          dismiss(id);
          if (event.detail === 0) document.getElementById('main')?.focus({ preventScroll: true });
        }}>
        <X size={17} aria-hidden="true" />
      </button>
    </li>
  );
}

export function ToastProvider({ children }) {
  const { pathname } = useLocation();
  const staffArea = pathname.startsWith('/staff/') && pathname !== '/staff/sign-in';
  const [toasts, setToasts] = useState([]);
  const [announcement, setAnnouncement] = useState(null);
  const nextId = useRef(0);
  const notify = useCallback((tone, message, details = []) => {
    const toast = { id: ++nextId.current, tone, message, details, staffArea };
    setToasts((current) => [toast, ...current].slice(0, 3));
    setAnnouncement(toast);
  }, [staffArea]);
  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    setAnnouncement((current) => current?.id === id ? null : current);
  }, []);
  const visible = toasts.filter((toast) => toast.staffArea === staffArea);
  const currentAnnouncement = announcement?.staffArea === staffArea ? announcement : null;

  useEffect(() => {
    setToasts((current) => current.filter((toast) => toast.staffArea === staffArea));
    setAnnouncement((current) => current?.staffArea === staffArea ? current : null);
  }, [staffArea]);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="sr-only" role="status" aria-atomic="true">
        {currentAnnouncement && currentAnnouncement.tone !== 'error' && <span key={currentAnnouncement.id}>
          {currentAnnouncement.message} {currentAnnouncement.details.length === 1 && currentAnnouncement.details[0]}
        </span>}
      </div>
      <div className="sr-only" role="alert" aria-atomic="true">
        {currentAnnouncement?.tone === 'error' && <span key={currentAnnouncement.id}>
          {currentAnnouncement.message} {currentAnnouncement.details.length === 1 && currentAnnouncement.details[0]}
        </span>}
      </div>
      {visible.length > 0 && <ol className="toast-stack" aria-label="Notifications">
        {visible.map((toast) => <Toast key={toast.id} toast={toast} dismiss={dismiss} />)}
      </ol>}
    </ToastContext.Provider>
  );
}
