import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faBolt,
  faChartPie,
  faCircleCheck,
  faInbox,
  faLayerGroup,
  faListUl,
  faPlus,
  faShareFromSquare,
  faUsers,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { ticketsApi } from '../api/client';
import { useCurrentUser } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTicketUpdates } from '../context/NotificationCenterContext';
import {
  Avatar,
  AvatarStack,
  CountPill,
  EmptyState,
  Page,
  PageHeader,
  Spinner,
  StatusBadge,
} from '../components/ui';
import {
  STATUS_TONE,
  buttonClass,
  cellArea,
  cn,
  panelClass,
  panelHeaderClass,
  rowLinkClass,
  tableStyles,
  ticketCodeClass,
  tone,
  type Tone,
} from '../lib/styles';
import { STATUSES, formatDate, parseDate, ticketCode, timeAgo } from '../utils/format';
import type { Assignee, Ticket, TicketStatus } from '../types';

const ACTIVE: TicketStatus[] = ['open', 'in_progress'];
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
};

interface KpiCardProps {
  icon: IconDefinition;
  tone: Tone;
  label: string;
  value: ReactNode;
  hint: string;
  to: string;
}

const KpiCard = ({ icon, tone: cardTone, label, value, hint, to }: KpiCardProps) => (
  <Link
    to={to}
    className={cn(
      'relative flex flex-col gap-1 overflow-hidden rounded-lg border border-line bg-surface px-5 py-[18px] shadow-sm transition-[border-color,box-shadow,transform] duration-150 max-sm:p-3.5',
      // Coloured strip along the top edge
      'before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-(--c) before:opacity-85',
      'hover:-translate-y-px hover:border-(--c) hover:shadow-md',
      tone[cardTone]
    )}
  >
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm font-medium text-fg-2">{label}</span>
      <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-(--c-soft) text-[14px] text-(--c) max-sm:size-7 max-sm:text-xs">
        <FontAwesomeIcon icon={icon} />
      </span>
    </div>
    <span className="text-4xl font-[650] leading-[1.1] tracking-[-0.03em] tabular-nums max-sm:text-3xl">{value}</span>
    <span className="text-[12.5px] text-fg-3 max-sm:text-2xs">{hint}</span>
  </Link>
);

const SectionTitle = ({ id, children, action }: { id: string; children: ReactNode; action?: ReactNode }) => (
  <div className="mb-3 flex items-center justify-between gap-3">
    <h2 id={id} className="text-sm font-semibold uppercase tracking-[0.06em] text-fg-3">
      {children}
    </h2>
    {action}
  </div>
);

const PanelTitle = ({ icon, children }: { icon: IconDefinition; children: ReactNode }) => (
  <h3 className="flex items-center gap-2 text-[14.5px] font-semibold">
    <FontAwesomeIcon icon={icon} className="text-fg-3" />
    {children}
  </h3>
);

const barTrackClass = 'col-span-full flex h-1.5 overflow-hidden rounded-full bg-surface-hover';
const barFillClass = 'h-full rounded-full bg-(--c) transition-[width] duration-400';

interface Workload extends Assignee {
  open: number;
  in_progress: number;
}

const t = tableStyles('panel');

const DashboardPage = () => {
  const user = useCurrentUser();
  const toast = useToast();
  const navigate = useNavigate();
  // tickets: assigned to me (my work). delegated: ones I created or assigned to someone else
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [delegated, setDelegated] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [toMe, byMe] = await Promise.all([ticketsApi.assignedToMe(), ticketsApi.assignedByMe()]);
      setTickets(toMe);
      setDelegated(byMe);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  // Someone else changed a ticket: reload so statuses and counts stay current
  useTicketUpdates(() => {
    load();
  });

  const stats = useMemo(() => {
    const counts = Object.fromEntries(STATUSES.map((s) => [s.value, 0])) as Record<TicketStatus, number>;
    const workload = new Map<number, Workload>();
    const weekAgo = Date.now() - WEEK_MS;
    let thisWeek = 0;

    tickets.forEach((ticket) => {
      counts[ticket.status] += 1;
      if ((parseDate(ticket.created_at)?.getTime() ?? 0) >= weekAgo) thisWeek += 1;
    });

    // Active work of the people I handed tickets to
    delegated.forEach((ticket) => {
      if (ticket.status === 'open' || ticket.status === 'in_progress') {
        const status = ticket.status;
        ticket.assignees.forEach((a) => {
          if (a.id === user.id) return;
          const entry = workload.get(a.id) ?? { ...a, open: 0, in_progress: 0 };
          entry[status] += 1;
          workload.set(a.id, entry);
        });
      }
    });

    const total = tickets.length;
    const active = counts.open + counts.in_progress;
    const done = counts.resolved + counts.closed;
    const createdAt = (ticket: Ticket) => parseDate(ticket.created_at)?.getTime() ?? 0;

    return {
      counts,
      total,
      active,
      done,
      thisWeek,
      resolution: total ? Math.round((done / total) * 100) : 0,
      // My created tickets that nobody has been assigned to yet
      unassigned: delegated.filter((ticket) => !ticket.assignees.length && ACTIVE.includes(ticket.status)),
      workload: [...workload.values()].sort((a, b) => b.open + b.in_progress - (a.open + a.in_progress)),
      // Oldest active work first, so you see what has waited longest
      queue: tickets.filter((ticket) => ACTIVE.includes(ticket.status)).sort((a, b) => createdAt(a) - createdAt(b)),
    };
  }, [tickets, delegated, user.id]);

  const maxLoad = Math.max(1, ...stats.workload.map((w) => w.open + w.in_progress));
  // Newest from both lists; a ticket can be in both, so keep each once
  const recent = [...new Map([...tickets, ...delegated].map((ticket) => [ticket.id, ticket])).values()]
    .sort((a, b) => (parseDate(b.created_at)?.getTime() ?? 0) - (parseDate(a.created_at)?.getTime() ?? 0))
    .slice(0, 8);
  const shortList = stats.queue;
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Page>
      <PageHeader
        eyebrow={today}
        title={`${greeting()}, ${user.name.split(' ')[0]}`}
        description="Here is your work, and the work you have handed to others."
        actions={
          <>
            <Link to="/tickets" className={buttonClass()}>
              <FontAwesomeIcon icon={faListUl} />
              View tickets
            </Link>
            <Link to="/tickets/new" className={buttonClass({ variant: 'primary' })}>
              <FontAwesomeIcon icon={faPlus} />
              New ticket
            </Link>
          </>
        }
      />

      {loading ? (
        <div className={panelClass(false, 'grid min-h-60 place-items-center')}>
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          {/* ---------- KPIs ---------- */}
          <section aria-labelledby="overview-title">
            <SectionTitle id="overview-title">Overview</SectionTitle>
            <div className="grid grid-cols-2 gap-4 max-sm:gap-2.5 lg:grid-cols-4">
              <KpiCard
                icon={faLayerGroup}
                tone="violet"
                label="Assigned to you"
                value={stats.total}
                hint={`${stats.thisWeek} created in the last 7 days`}
                to="/tickets"
              />
              <KpiCard
                icon={faBolt}
                tone="amber"
                label="Active"
                value={stats.active}
                hint={`${stats.counts.open} open · ${stats.counts.in_progress} in progress`}
                to="/tickets?status=open"
              />
              <KpiCard
                icon={faShareFromSquare}
                tone="blue"
                label="Assigned by you"
                value={delegated.length}
                hint={
                  stats.unassigned.length
                    ? `${stats.unassigned.length} still need someone assigned`
                    : 'Created by you or handed to others'
                }
                to="/tickets?view=by-me"
              />
              <KpiCard
                icon={faCircleCheck}
                tone="green"
                label="Resolution rate"
                value={`${stats.resolution}%`}
                hint={`${stats.counts.resolved} resolved · ${stats.counts.closed} closed`}
                to="/tickets?status=resolved"
              />
            </div>
          </section>

          {/* ---------- Analysis ---------- */}
          <section aria-labelledby="insights-title">
            <SectionTitle id="insights-title">Insights</SectionTitle>
            <div
              className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3"
            >
              {/* With three cards, the first spans the row until there is room for all three */}
              <div className={panelClass(false, 'md:max-xl:col-span-full')}>
                <header className={panelHeaderClass}>
                  <PanelTitle icon={faChartPie}>Status breakdown</PanelTitle>
                </header>
                <ul className="-mx-2 flex flex-col gap-1">
                  {STATUSES.map((s) => {
                    const count = stats.counts[s.value];
                    const pct = stats.total ? Math.round((count / stats.total) * 100) : 0;
                    return (
                      <li key={s.value}>
                        <Link
                          to={`/tickets?status=${s.value}`}
                          className={cn(
                            'grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 rounded-sm p-2 transition-colors hover:bg-surface-2',
                            tone[STATUS_TONE[s.value]]
                          )}
                        >
                          <span className="flex items-center gap-2 text-md font-medium">
                            <span className="size-2 shrink-0 rounded-[3px] bg-(--c)" />
                            {s.label}
                          </span>
                          <span className="text-sm font-semibold tabular-nums">
                            {count} <span className="font-medium text-fg-3">({pct}%)</span>
                          </span>
                          <span className={barTrackClass}>
                            <span className={barFillClass} style={{ width: `${pct}%` }} />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className={panelClass()}>
                <header className={panelHeaderClass}>
                  <PanelTitle icon={faUsers}>Delegated work</PanelTitle>
                  <span className="text-xs text-fg-3">Active tickets</span>
                </header>
                {stats.workload.length === 0 ? (
                  <p className="text-xs leading-[1.6] text-fg-3">You haven&rsquo;t handed any active tickets to others.</p>
                ) : (
                  <ul className="flex flex-col gap-3.5">
                    {stats.workload.slice(0, 6).map((w) => (
                      <li key={w.id} className="flex items-center gap-2.5">
                        <Avatar id={w.id} name={w.name} size="sm" />
                        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                          <div className="flex justify-between gap-2 text-md font-medium">
                            <span className="truncate">{w.name}</span>
                            <strong className="tabular-nums">{w.open + w.in_progress}</strong>
                          </div>
                          <span className={barTrackClass} title={`${w.open} open, ${w.in_progress} in progress`}>
                            <span
                              className={cn(barFillClass, 'rounded-none', tone.blue)}
                              style={{ width: `${(w.open / maxLoad) * 100}%` }}
                            />
                            <span
                              className={cn(barFillClass, 'rounded-none', tone.amber)}
                              style={{ width: `${(w.in_progress / maxLoad) * 100}%` }}
                            />
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className={panelClass()}>
                <header className={panelHeaderClass}>
                  <PanelTitle icon={faBolt}>Up next</PanelTitle>
                  <CountPill>{shortList.length}</CountPill>
                </header>
                {shortList.length === 0 ? (
                  <p className="text-xs leading-[1.6] text-fg-3">You have no active tickets right now.</p>
                ) : (
                  <ul className="-mx-2">
                    {shortList.slice(0, 5).map((ticket) => (
                      <li key={ticket.id}>
                        <Link
                          to={`/tickets/${ticket.id}`}
                          className="flex min-h-10 items-center gap-2.5 rounded-sm p-2 transition-colors hover:bg-surface-hover"
                        >
                          <span className={ticketCodeClass}>{ticketCode(ticket.id)}</span>
                          <span className="flex-1 truncate">{ticket.title}</span>
                          <span className="whitespace-nowrap text-xs text-fg-3">{timeAgo(ticket.created_at)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          {/* ---------- Recent ---------- */}
          <section aria-labelledby="recent-title">
            <SectionTitle
              id="recent-title"
              action={
                <Link to="/tickets" className="inline-flex items-center gap-1.5 font-medium text-primary-ink hover:underline">
                  View all <FontAwesomeIcon icon={faArrowRight} />
                </Link>
              }
            >
              Recent tickets
            </SectionTitle>
            <div className={panelClass(true)}>
              {recent.length === 0 ? (
                <EmptyState
                  icon={faInbox}
                  title="No tickets yet"
                  action={
                    <Link to="/tickets/new" className={buttonClass({ variant: 'primary' })}>
                      <FontAwesomeIcon icon={faPlus} />
                      Create a ticket
                    </Link>
                  }
                >
                  Tickets you create, assign or are assigned will show up here.
                </EmptyState>
              ) : (
                <div className={t.wrap}>
                  <table className={t.table}>
                    <thead className={t.thead}>
                      <tr>
                        <th className={t.th}>Ticket</th>
                        <th className={t.th}>Status</th>
                        <th className={t.th}>Assignees</th>
                        <th className={t.th}>Created</th>
                      </tr>
                    </thead>
                    <tbody className={t.tbody}>
                      {recent.map((ticket) => (
                        <tr
                          key={ticket.id}
                          className={cn(t.tr, 'cursor-pointer transition-colors')}
                          onClick={() => navigate(`/tickets/${ticket.id}`)}
                        >
                          <td className={cn(t.td, cellArea.mainWide)}>
                            <div className="flex min-w-0 max-w-[520px] items-center gap-3 max-sm:flex-wrap max-sm:gap-x-2.5 max-sm:gap-y-1">
                              <span className={ticketCodeClass}>{ticketCode(ticket.id)}</span>
                              <div className="flex min-w-0 flex-1 flex-col max-sm:order-2 max-sm:basis-full">
                                <Link
                                  to={`/tickets/${ticket.id}`}
                                  className={cn(rowLinkClass, 'truncate')}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {ticket.title}
                                </Link>
                                <span className="truncate text-xs text-fg-3">{ticket.description}</span>
                              </div>
                            </div>
                          </td>
                          <td className={cn(t.td, cellArea.status)}>
                            <StatusBadge status={ticket.status} />
                          </td>
                          <td className={cn(t.td, cellArea.assignees)}>
                            <AvatarStack users={ticket.assignees} />
                          </td>
                          <td className={cn(t.td, cellArea.hideSm, 'whitespace-nowrap text-fg-3')}>
                            {formatDate(ticket.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </Page>
  );
};

export default DashboardPage;
