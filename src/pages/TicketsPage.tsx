import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowsRotate,
  faInbox,
  faMagnifyingGlass,
  faPaperclip,
  faPlus,
  faUserPlus,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { ticketsApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useTicketUpdates } from '../context/NotificationCenterContext';
import { useUsers } from '../hooks/useUsers';
import AssignModal from '../components/AssignModal';
import {
  AvatarStack,
  Button,
  EmptyState,
  IconInput,
  Page,
  PageHeader,
  Spinner,
  StatusBadge,
  Tabs,
} from '../components/ui';
import { cellArea, checkboxClass, cn, rowLinkClass, tableStyles, ticketCodeClass } from '../lib/styles';
import { STATUSES, formatDate, formatHours, ticketCode, timeAgo } from '../utils/format';
import type { Ticket, TicketStatus } from '../types';

type StatusFilter = 'all' | TicketStatus;

const STATUS_TABS: { value: StatusFilter; label: string }[] = [{ value: 'all', label: 'All' }, ...STATUSES];

const isStatusFilter = (value: string | null): value is StatusFilter =>
  STATUS_TABS.some((tab) => tab.value === value);

// The two lists: /tickets/assigned-to-me and /tickets/assigned-by-me
export type TicketView = 'to-me' | 'by-me';

const VIEW_TABS: { value: TicketView; label: string }[] = [
  { value: 'to-me', label: 'Assigned to me' },
  { value: 'by-me', label: 'Assigned by me' },
];

const VIEW_COPY: Record<TicketView, { description: string; empty: string }> = {
  'to-me': {
    description: 'Tickets someone has assigned to you.',
    empty: 'When someone assigns you a ticket it will appear here.',
  },
  'by-me': {
    description: 'Tickets you created or assigned to someone else.',
    empty: 'Tickets you create or assign to others will show up here.',
  },
};

const t = tableStyles('list');

const TicketsPage = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { users } = useUsers();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  // Ticket ids being assigned: one row's button, or the bulk selection
  const [assigning, setAssigning] = useState<number[] | null>(null);

  const [viewCounts, setViewCounts] = useState<Record<TicketView, number | undefined>>({
    'to-me': undefined,
    'by-me': undefined,
  });

  const view: TicketView = searchParams.get('view') === 'by-me' ? 'by-me' : 'to-me';
  const statusParam = searchParams.get('status');
  const status: StatusFilter = isStatusFilter(statusParam) ? statusParam : 'all';

  // Fetch both lists in full and filter locally, so view and status counts stay accurate
  const load = useCallback(async () => {
    try {
      const [toMe, byMe] = await Promise.all([ticketsApi.assignedToMe(), ticketsApi.assignedByMe()]);
      setViewCounts({ 'to-me': toMe.length, 'by-me': byMe.length });
      setTickets(view === 'by-me' ? byMe : toMe);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast, view]);

  useEffect(() => {
    load();
  }, [load]);

  // Someone else changed a ticket: reload so statuses and counts stay current
  useTicketUpdates(() => {
    load();
  });

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { all: tickets.length, open: 0, in_progress: 0, resolved: 0, closed: 0 };
    tickets.forEach((ticket) => (c[ticket.status] += 1));
    return c;
  }, [tickets]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#0*/, '');
    return tickets.filter((ticket) => {
      if (status !== 'all' && ticket.status !== status) return false;
      if (!q) return true;
      return (
        String(ticket.id) === q ||
        ticket.title.toLowerCase().includes(q) ||
        ticket.description.toLowerCase().includes(q) ||
        ticket.assignees.some((a) => a.name.toLowerCase().includes(q))
      );
    });
  }, [tickets, status, query]);

  // Keep ?view= and ?status= in the URL so links and the back button work
  const setParams = (next: { view: TicketView; status: StatusFilter }) => {
    setSelected(new Set());
    const params: Record<string, string> = {};
    if (next.view !== 'to-me') params.view = next.view;
    if (next.status !== 'all') params.status = next.status;
    setSearchParams(params);
  };

  const setStatus = (value: StatusFilter) => setParams({ view, status: value });

  const setView = (value: TicketView) => {
    if (value === view) return;
    setLoading(true);
    setParams({ view: value, status });
  };

  const toggle = (id: number) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const allVisibleSelected = visible.length > 0 && visible.every((ticket) => selected.has(ticket.id));
  const toggleAll = () => setSelected(allVisibleSelected ? new Set() : new Set(visible.map((ticket) => ticket.id)));

  return (
    <Page>
      <PageHeader
        title="Tickets"
        description={VIEW_COPY[view].description}
        actions={
          <>
            <Button
              onClick={() => {
                setRefreshing(true);
                load();
              }}
              disabled={refreshing}
            >
              <FontAwesomeIcon icon={faArrowsRotate} spin={refreshing} />
              Refresh
            </Button>
            <Button variant="primary" onClick={() => navigate('/tickets/new')}>
              <FontAwesomeIcon icon={faPlus} />
              New ticket
            </Button>
          </>
        }
      />

      <Tabs
        items={VIEW_TABS.map((v) => ({ ...v, count: viewCounts[v.value] }))}
        value={view}
        onChange={setView}
      />

      <div className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-line">
          <Tabs
            variant="underline"
            items={STATUS_TABS.map((s) => ({ ...s, count: counts[s.value] }))}
            value={status}
            onChange={setStatus}
          />
          <IconInput
            icon={faMagnifyingGlass}
            wrapperClassName="mb-2 max-w-[340px] max-md:max-w-none max-md:basis-full max-sm:order-first max-sm:mb-3"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, description, #id or assignee"
          />
        </div>

        {selected.size > 0 && (
          <div className="mt-3 flex animate-fade-in items-center gap-2.5 rounded-md border border-primary/25 bg-primary-soft px-4 py-2.5 text-sm text-primary-ink max-sm:flex-wrap">
            <span className="mr-auto">
              <strong>{selected.size}</strong> selected
            </span>
            <Button variant="primary" size="sm" onClick={() => setAssigning([...selected])}>
              <FontAwesomeIcon icon={faUserPlus} />
              Assign
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              <FontAwesomeIcon icon={faXmark} />
              Clear
            </Button>
          </div>
        )}

        {loading ? (
          <div className="grid min-h-[280px] place-items-center">
            <Spinner size="lg" />
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            className="py-16"
            icon={faInbox}
            title={tickets.length ? 'No tickets match your filters' : 'No tickets yet'}
            action={
              !tickets.length ? (
                <Button variant="primary" onClick={() => navigate('/tickets/new')}>
                  <FontAwesomeIcon icon={faPlus} />
                  Create a ticket
                </Button>
              ) : null
            }
          >
            {tickets.length ? 'Try a different status or search term.' : VIEW_COPY[view].empty}
          </EmptyState>
        ) : (
          <div className={t.wrap}>
            <table className={t.table}>
              <thead className={t.thead}>
                <tr>
                  <th className={cn(t.th, 'w-11 pr-0')}>
                    <input
                      type="checkbox"
                      className={checkboxClass}
                      checked={allVisibleSelected}
                      onChange={toggleAll}
                      aria-label="Select all"
                    />
                  </th>
                  <th className={t.th}>Ticket</th>
                  <th className={t.th}>Status</th>
                  <th className={t.th}>Assignees</th>
                  <th className={cn(t.th, 'max-lg:hidden')}>Estimate</th>
                  <th className={cn(t.th, 'max-lg:hidden')}>Created</th>
                  <th className={t.th}>Updated</th>
                  <th className={cn(t.th, 'w-[1%]')} aria-label="Actions" />
                </tr>
              </thead>
              <tbody className={t.tbody}>
                {visible.map((ticket) => {
                  const isSelected = selected.has(ticket.id);
                  return (
                    <tr
                      key={ticket.id}
                      className={cn(
                        t.tr,
                        'cursor-pointer transition-colors',
                        isSelected && 'bg-primary-soft hover:bg-primary-soft'
                      )}
                      onClick={() => navigate(`/tickets/${ticket.id}`)}
                    >
                      <td className={cn(t.td, cellArea.check)} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          className={checkboxClass}
                          checked={isSelected}
                          onChange={() => toggle(ticket.id)}
                          aria-label={`Select ticket ${ticket.id}`}
                        />
                      </td>
                      <td className={cn(t.td, cellArea.main)}>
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
                          {ticket.attachments.length > 0 && (
                            <span
                              className="inline-flex shrink-0 items-center gap-1 text-xs text-fg-3"
                              title={`${ticket.attachments.length} attachment(s)`}
                            >
                              <FontAwesomeIcon icon={faPaperclip} />
                              {ticket.attachments.length}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={cn(t.td, cellArea.status)}>
                        <StatusBadge status={ticket.status} />
                      </td>
                      <td className={cn(t.td, cellArea.assignees)}>
                        <AvatarStack users={ticket.assignees} />
                      </td>
                      <td className={cn(t.td, cellArea.hideMd)}>{formatHours(ticket.estimated_time)}</td>
                      <td className={cn(t.td, cellArea.hideMd, 'whitespace-nowrap')}>{formatDate(ticket.created_at)}</td>
                      <td className={cn(t.td, cellArea.hideSm, 'whitespace-nowrap text-fg-3')}>
                        {timeAgo(ticket.updated_at)}
                      </td>
                      <td className={cn(t.td, cellArea.action)} onClick={(e) => e.stopPropagation()}>
                        <Button size="sm" onClick={() => setAssigning([ticket.id])} title="Assign this ticket">
                          <FontAwesomeIcon icon={faUserPlus} />
                          <span className="max-sm:hidden">Assign</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {assigning && (
        <AssignModal
          ticketIds={assigning}
          users={users}
          alreadyAssigned={
            assigning.length === 1
              ? (tickets.find((ticket) => ticket.id === assigning[0])?.assignees ?? []).map((a) => a.id)
              : []
          }
          onClose={() => setAssigning(null)}
          onAssigned={(result, user) => {
            setAssigning(null);
            setSelected(new Set());
            const n = result.assigned.length;
            toast.success(
              n
                ? `Assigned ${n} ticket${n === 1 ? '' : 's'} to ${user.name}`
                : `${user.name} was already assigned to the selected tickets`
            );
            load();
          }}
        />
      )}
    </Page>
  );
};

export default TicketsPage;
