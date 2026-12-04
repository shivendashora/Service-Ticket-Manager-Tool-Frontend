import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faBell, faCircleCheck, faCircleExclamation, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Spinner } from '../components/ui';
import { cn, iconButtonClass } from '../lib/styles';

// Top-right popups that stay on screen across page changes, e.g. a live "ticket updated"
// notification. Clicking one with an href opens that page.

export type NotificationKind = 'progress' | 'success' | 'error' | 'info';

export interface AppNotification {
  id: number;
  kind: NotificationKind;
  title: string;
  message?: string;
  /** When set, the popup is a link to this page */
  href?: string;
  /** Call to action under the message, e.g. "Open ticket" */
  actionLabel?: string;
}

type NotificationInput = Omit<AppNotification, 'id'>;

interface NotificationApi {
  /** Shows a notification and returns its id, for update() and dismiss() */
  show: (notification: NotificationInput) => number;
  update: (id: number, changes: Partial<NotificationInput>) => void;
  dismiss: (id: number) => void;
}

/** How long a finished notification stays before it goes away; "progress" stays until updated */
const VISIBLE_MS: Record<Exclude<NotificationKind, 'progress'>, number> = {
  success: 6000,
  info: 8000,
  error: 12000,
};

const NotificationContext = createContext<NotificationApi | null>(null);

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
  const [items, setItems] = useState<AppNotification[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.filter((n) => n.id !== id));
  }, []);

  const show = useCallback((notification: NotificationInput) => {
    const id = ++nextId.current;
    setItems((list) => [...list, { ...notification, id }]);
    return id;
  }, []);

  const update = useCallback((id: number, changes: Partial<NotificationInput>) => {
    setItems((list) => list.map((n) => (n.id === id ? { ...n, ...changes } : n)));
  }, []);

  const api = useMemo<NotificationApi>(() => ({ show, update, dismiss }), [show, update, dismiss]);

  return (
    <NotificationContext.Provider value={api}>
      {children}
      {/* Below the mobile top bar on phones; top-right corner on larger screens */}
      <div
        className="pointer-events-none fixed top-4 right-4 z-100 flex w-[min(360px,calc(100vw-32px))] flex-col gap-2.5 max-md:top-[72px]"
        aria-live="polite"
      >
        {items.map((n) => (
          <NotificationCard key={n.id} notification={n} onDismiss={dismiss} />
        ))}
      </div>
    </NotificationContext.Provider>
  );
};

const ICONS: Record<NotificationKind, ReactNode> = {
  progress: <Spinner size="sm" />,
  success: <FontAwesomeIcon icon={faCircleCheck} />,
  error: <FontAwesomeIcon icon={faCircleExclamation} />,
  info: <FontAwesomeIcon icon={faBell} />,
};

const ACCENT: Record<NotificationKind, string> = {
  progress: 'text-primary',
  success: 'text-green',
  error: 'text-danger',
  info: 'text-primary',
};

interface NotificationCardProps {
  notification: AppNotification;
  /** Stable (from useCallback), so the auto-dismiss timer isn't restarted by other notifications */
  onDismiss: (id: number) => void;
}

const NotificationCard = ({ notification: n, onDismiss }: NotificationCardProps) => {
  const duration = n.kind === 'progress' ? null : VISIBLE_MS[n.kind];
  const close = () => onDismiss(n.id);

  // Finished notifications leave on their own; restarts if the kind changes (progress -> success)
  useEffect(() => {
    if (duration === null) return undefined;
    const timer = setTimeout(() => onDismiss(n.id), duration);
    return () => clearTimeout(timer);
  }, [duration, n.id, n.kind, onDismiss]);

  const body = (
    <>
      <span className={cn('mt-0.5 shrink-0 text-base', ACCENT[n.kind])}>{ICONS[n.kind]}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 pr-6">
        <strong className="text-md font-semibold text-fg">{n.title}</strong>
        {n.message && <span className="text-sm text-fg-2 [overflow-wrap:anywhere]">{n.message}</span>}
        {n.href && (
          <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-ink">
            {n.actionLabel ?? 'Open'} <FontAwesomeIcon icon={faArrowRight} />
          </span>
        )}
      </span>
    </>
  );

  return (
    <div
      role={n.kind === 'error' ? 'alert' : 'status'}
      className="pointer-events-auto relative animate-toast-in overflow-hidden rounded-lg border border-line bg-surface shadow-lg"
    >
      {n.href ? (
        <Link
          to={n.href}
          onClick={close}
          className="flex items-start gap-3 p-3.5 transition-colors hover:bg-surface-2"
        >
          {body}
        </Link>
      ) : (
        <div className="flex items-start gap-3 p-3.5">{body}</div>
      )}

      <button
        type="button"
        className={iconButtonClass('sm', 'absolute top-2 right-2')}
        onClick={close}
        aria-label="Dismiss notification"
      >
        <FontAwesomeIcon icon={faXmark} />
      </button>

      {/* Shrinking bar showing how long a finished notification stays */}
      {duration !== null && (
        <span
          key={n.kind}
          className={cn('absolute inset-x-0 bottom-0 h-[3px] origin-left animate-countdown bg-current', ACCENT[n.kind])}
          style={{ animationDuration: `${duration}ms` }}
        />
      )}
    </div>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used inside <NotificationProvider>');
  return context;
};
