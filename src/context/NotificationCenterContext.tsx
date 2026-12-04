import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { notificationsApi, socketUrl } from '../api/client';
import { ticketCode } from '../utils/format';
import type { TicketNotification } from '../types';
import { useNotifications } from './NotificationContext';

// The signed-in user's ticket notifications, for the bell and its panel.
// Stored ones are loaded over REST; new ones stream in over /ws/notification (one
// connection per user, covering every ticket they work on) and also pop up top-right.

interface NotificationCenterValue {
  items: TicketNotification[];
  unreadCount: number;
  loading: boolean;
  /** False while the live connection is down (it reconnects on its own) */
  live: boolean;
  markRead: (id: number) => void;
  markAllRead: () => void;
  reload: () => Promise<void>;
  /** Calls the listener with the ticket id whenever a live update arrives; returns an unsubscribe */
  subscribe: (listener: TicketUpdateListener) => () => void;
}

type TicketUpdateListener = (ticketId: number) => void;

const NotificationCenterContext = createContext<NotificationCenterValue | null>(null);

/** Waits between reconnect attempts, growing up to the last value */
const RECONNECT_DELAYS_MS = [1000, 2000, 5000, 10000, 30000];

/** "Bob Agent updated #0012" */
// eslint-disable-next-line react-refresh/only-export-components
export const notificationTitle = (n: TicketNotification) =>
  `${n.actor?.name ?? 'Someone'} updated ${ticketCode(n.ticket_id)}`;

export const NotificationCenterProvider = ({ children }: { children: ReactNode }) => {
  const popups = useNotifications();
  const [items, setItems] = useState<TicketNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  // Pages showing ticket data, so they can reload when someone else changes a ticket
  const listenersRef = useRef(new Set<TicketUpdateListener>());

  const reload = useCallback(async () => {
    try {
      const data = await notificationsApi.list();
      setItems(data.notifications);
      setUnreadCount(data.unread_count);
    } catch {
      // Keep what we have; the bell still works with the live stream
    } finally {
      setLoading(false);
    }
  }, []);

  // The popup API is stable, but keep it in a ref so the socket effect never reconnects because of it
  const popupsRef = useRef(popups);
  useEffect(() => {
    popupsRef.current = popups;
  }, [popups]);

  // Latest list, so markRead can check read state without depending on items
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    reload();

    let socket: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let stopped = false;

    const connect = () => {
      socket = new WebSocket(socketUrl('/ws/notification'));

      socket.onopen = () => {
        setLive(true);
        // Catch up on anything stored while we were disconnected
        if (attempt > 0) reload();
        attempt = 0;
      };

      socket.onmessage = (event) => {
        let data: { type?: string; notification?: TicketNotification };
        try {
          data = JSON.parse(event.data as string);
        } catch {
          return;
        }
        const notification = data.notification;
        if (data.type !== 'notification' || !notification) return;

        setItems((list) =>
          list.some((n) => n.id === notification.id) ? list : [notification, ...list]
        );
        setUnreadCount((count) => count + 1);
        listenersRef.current.forEach((listener) => listener(notification.ticket_id));
        popupsRef.current.show({
          kind: 'info',
          title: notificationTitle(notification),
          message: notification.message,
          href: `/tickets/${notification.ticket_id}`,
          actionLabel: 'Open ticket',
        });
      };

      socket.onclose = () => {
        setLive(false);
        if (stopped) return;
        const delay = RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)];
        attempt += 1;
        retryTimer = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      socket?.close();
    };
  }, [reload]);

  const markRead = useCallback((id: number) => {
    const target = itemsRef.current.find((n) => n.id === id);
    if (!target || target.read_at) return;
    const now = new Date().toISOString();
    setItems((list) => list.map((n) => (n.id === id ? { ...n, read_at: now } : n)));
    setUnreadCount((count) => Math.max(0, count - 1));
    notificationsApi.markRead(id).catch(() => {});
  }, []);

  const markAllRead = useCallback(() => {
    const now = new Date().toISOString();
    setItems((list) => list.map((n) => (n.read_at ? n : { ...n, read_at: now })));
    setUnreadCount(0);
    notificationsApi.markAllRead().catch(() => reload());
  }, [reload]);

  const subscribe = useCallback((listener: TicketUpdateListener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const value = useMemo<NotificationCenterValue>(
    () => ({ items, unreadCount, loading, live, markRead, markAllRead, reload, subscribe }),
    [items, unreadCount, loading, live, markRead, markAllRead, reload, subscribe]
  );

  return <NotificationCenterContext.Provider value={value}>{children}</NotificationCenterContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useNotificationCenter = () => {
  const context = useContext(NotificationCenterContext);
  if (!context) throw new Error('useNotificationCenter must be used inside <NotificationCenterProvider>');
  return context;
};

/**
 * Runs onUpdate(ticketId) when someone else's change to a ticket arrives live,
 * so a page can reload and show the new state. The latest callback is always used.
 */
// eslint-disable-next-line react-refresh/only-export-components
export const useTicketUpdates = (onUpdate: TicketUpdateListener) => {
  const { subscribe } = useNotificationCenter();
  const callbackRef = useRef(onUpdate);
  useEffect(() => {
    callbackRef.current = onUpdate;
  }, [onUpdate]);
  useEffect(() => subscribe((ticketId) => callbackRef.current(ticketId)), [subscribe]);
};
