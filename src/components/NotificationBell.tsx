import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBell, faCheckDouble } from '@fortawesome/free-solid-svg-icons';
import { useNotificationCenter } from '../context/NotificationCenterContext';
import { cn, iconButtonClass, ticketCodeClass } from '../lib/styles';
import { ticketCode, timeAgo } from '../utils/format';
import type { NotificationChange, TicketNotification } from '../types';
import { Avatar, Button, EmptyState, Spinner, Tabs } from './ui';

type Filter = 'all' | 'unread';

interface NotificationBellProps {
  /** "sidebar": the panel opens to the right of the desktop sidebar; "topbar": below the phone top bar */
  placement: 'sidebar' | 'topbar';
}

/** "Status: Open → Resolved", or "Attachments: added 2 links", or "Description edited" */
const ChangeLine = ({ change }: { change: NotificationChange }) => {
  if (change.from !== null && change.to !== null) {
    return (
      <>
        {change.label}: <span className="text-fg-3">{change.from}</span> → <span className="font-medium text-fg">{change.to}</span>
      </>
    );
  }
  return <>{change.to ? `${change.label}: ${change.to}` : `${change.label} edited`}</>;
};

const NotificationRow = ({ notification: n, onOpen }: { notification: TicketNotification; onOpen: () => void }) => {
  const unread = !n.read_at;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2',
          unread && 'bg-primary-soft/50 hover:bg-primary-soft'
        )}
      >
        {n.actor ? (
          <Avatar id={n.actor.id} name={n.actor.name} size="sm" />
        ) : (
          <span className="grid size-[26px] shrink-0 place-items-center rounded-full bg-surface-hover text-xs text-fg-3">
            <FontAwesomeIcon icon={faBell} />
          </span>
        )}

        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-md leading-snug">
            <strong className="font-semibold">{n.actor?.name ?? 'Someone'}</strong> updated{' '}
            <span className={ticketCodeClass}>{ticketCode(n.ticket_id)}</span>{' '}
            <span className="font-medium">{n.ticket_title}</span>
          </span>
          {n.changes.length > 0 && (
            <ul className="flex flex-col gap-0.5 text-xs text-fg-2">
              {n.changes.map((change) => (
                <li key={change.field} className="truncate">
                  <ChangeLine change={change} />
                </li>
              ))}
            </ul>
          )}
          <span className="text-2xs text-fg-3">{timeAgo(n.created_at)}</span>
        </span>

        {unread && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
      </button>
    </li>
  );
};

const NotificationBell = ({ placement }: NotificationBellProps) => {
  const { items, unreadCount, loading, live, markRead, markAllRead } = useNotificationCenter();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);

  // Close on a click outside the bell and panel, or on Escape
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const visible = filter === 'unread' ? items.filter((n) => !n.read_at) : items;

  const openNotification = (n: TicketNotification) => {
    markRead(n.id);
    setOpen(false);
    navigate(`/tickets/${n.ticket_id}`);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={iconButtonClass('md', cn('relative', placement === 'topbar' && 'size-10', open && 'bg-surface-hover text-fg'))}
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <FontAwesomeIcon icon={faBell} />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10.5px] font-semibold leading-none text-white ring-2 ring-surface">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className={cn(
            'z-50 flex max-h-[min(560px,calc(100vh-96px))] animate-pop-in flex-col overflow-hidden rounded-lg border border-line bg-surface text-left shadow-lg',
            placement === 'sidebar' ? 'absolute top-0 left-full ml-3 w-[380px]' : 'fixed inset-x-3 top-[64px]'
          )}
        >
          <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg">Notifications</h2>
              <span
                className={cn('size-2 rounded-full', live ? 'bg-green' : 'bg-fg-3/50')}
                title={live ? 'Live: new updates appear instantly' : 'Reconnecting…'}
              />
            </div>
            <Button variant="ghost" size="sm" onClick={markAllRead} disabled={unreadCount === 0}>
              <FontAwesomeIcon icon={faCheckDouble} />
              Mark all as read
            </Button>
          </header>

          <div className="border-b border-line px-3 py-2">
            <Tabs
              items={[
                { value: 'all', label: 'All', count: items.length },
                { value: 'unread', label: 'Unread', count: unreadCount },
              ]}
              value={filter}
              onChange={setFilter}
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? (
              <div className="grid min-h-40 place-items-center">
                <Spinner />
              </div>
            ) : visible.length === 0 ? (
              <EmptyState icon={faBell} title={filter === 'unread' ? "You're all caught up" : 'No notifications yet'}>
                {filter === 'unread'
                  ? 'Nothing new since you last checked.'
                  : 'When someone updates a ticket you work on, it shows up here.'}
              </EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {visible.map((n) => (
                  <NotificationRow key={n.id} notification={n} onOpen={() => openNotification(n)} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
