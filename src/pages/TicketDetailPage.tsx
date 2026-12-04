import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRotateLeft,
  faCircleExclamation,
  faCloudArrowUp,
  faImage,
  faLink,
  faPaperclip,
  faPen,
  faPlus,
  faTrash,
  faUserPlus,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { ApiError, attachmentUrl, ticketsApi } from '../api/client';
import { useCurrentUser } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTicketUpdates } from '../context/NotificationCenterContext';
import { useUsers } from '../hooks/useUsers';
import AssignModal from '../components/AssignModal';
import AttachmentGallery from '../components/AttachmentGallery';
import AttachmentPicker, { dropzoneClass, validateAttachments } from '../components/AttachmentPicker';
import {
  Avatar,
  BackLink,
  Button,
  ConfirmDialog,
  CountPill,
  EmptyState,
  IconButton,
  Input,
  Page,
  PageHeader,
  Spinner,
  StatusBadge,
  Textarea,
} from '../components/ui';
import { STATUS_TONE, buttonClass, cn, eyebrowClass, panelClass, ticketCodeClass, tone } from '../lib/styles';
import { STATUSES, formatBytes, formatDateTime, formatHours, ticketCode, timeAgo } from '../utils/format';
import type { Assignee, Attachment, NewAttachments, Ticket, TicketChanges, TicketStatus } from '../types';
import ChatComponent from '../components/chat-component';

const NO_ADDITIONS: NewAttachments = { links: [], images: [] };

/** Draft values as typed into the inputs (the estimate is still a string here) */
interface Edits {
  title?: string;
  description?: string;
  estimated_time?: string;
  status?: TicketStatus;
}

type Dialog = { type: 'assign' } | { type: 'delete' } | { type: 'unassign'; user: Assignee };

/** One request made by "Save changes" */
type SaveOp =
  | { kind: 'fields'; run: () => Promise<unknown> }
  | { kind: 'remove'; id: number; run: () => Promise<unknown> }
  | { kind: 'add'; run: () => Promise<unknown> };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Turns the draft edits into the PATCH body: only fields that really differ from the ticket
const fieldChanges = (ticket: Ticket, edits: Edits): TicketChanges => {
  const changes: TicketChanges = {};
  if (edits.title !== undefined && edits.title.trim() !== ticket.title) changes.title = edits.title.trim();
  if (edits.description !== undefined && edits.description.trim() !== ticket.description) {
    changes.description = edits.description.trim();
  }
  if (edits.estimated_time !== undefined) {
    const estimate = edits.estimated_time === '' ? null : Number(edits.estimated_time);
    if (estimate !== ticket.estimated_time) changes.estimated_time = estimate;
  }
  if (edits.status !== undefined && edits.status !== ticket.status) changes.status = edits.status;
  return changes;
};

const validate = (changes: TicketChanges, added: NewAttachments): string | null => {
  if (changes.title !== undefined && !changes.title) return 'Title is required.';
  if (changes.description !== undefined && !changes.description) return 'Description is required.';
  const estimate = changes.estimated_time;
  if (estimate !== undefined && estimate !== null && (!Number.isInteger(estimate) || estimate < 0)) {
    return 'Estimated time must be a whole number of hours.';
  }
  return validateAttachments(added);
};

/** Flat page section separated by a rule, so the ticket reads as one page rather than a stack of cards */
const DetailSection = ({
  title,
  action,
  className,
  children,
}: {
  title: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  <section className={cn('min-w-0 border-t border-line py-[22px]', className)}>
    <header className="mb-3 flex items-center justify-between gap-3">
      <h2 className={eyebrowClass}>{title}</h2>
      {action}
    </header>
    {children}
  </section>
);

const TicketDetailPage = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const user = useCurrentUser();
  const toast = useToast();
  const { users, nameOf } = useUsers();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  // Unsaved changes. Nothing is sent until "Save changes" is clicked.
  const [editing, setEditing] = useState(false); // creator's edit mode for fields and attachments
  const [edits, setEdits] = useState<Edits>({});
  const [removed, setRemoved] = useState<Set<number>>(() => new Set()); // attachment ids to remove
  const [added, setAdded] = useState<NewAttachments>(NO_ADDITIONS); // new links and images to upload
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const load = useCallback(async () => {
    try {
      setTicket(await ticketsApi.get(id));
      setNotFound(false);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 422)) setNotFound(true);
      else toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // Someone else saved this ticket: reload it in place. Unsaved edits are kept, since
  // they live in separate state on top of the loaded ticket.
  useTicketUpdates((ticketId) => {
    if (String(ticketId) === id) load();
  });

  if (loading) {
    return (
      <Page>
        <div className={panelClass(false, 'grid min-h-60 place-items-center')}>
          <Spinner size="lg" />
        </div>
      </Page>
    );
  }

  if (notFound || !ticket) {
    return (
      <Page>
        <div className={panelClass()}>
          <EmptyState
            icon={faPaperclip}
            title="Ticket not found"
            action={
              <Link to="/tickets" className={buttonClass()}>
                <FontAwesomeIcon icon={faArrowLeft} /> Back to tickets
              </Link>
            }
          >
            It may have been deleted, or you aren’t on it (creator, assignee or the one who assigned it).
          </EmptyState>
        </div>
      </Page>
    );
  }

  // Same rules as the backend: the creator edits everything,
  // assignees only the status, and anyone on the ticket can assign people
  const isCreator = ticket.created_by === user.id;
  const canChangeStatus = isCreator || ticket.assignees.some((a) => a.id === user.id);

  const draft = {
    title: edits.title ?? ticket.title,
    description: edits.description ?? ticket.description,
    estimated_time: edits.estimated_time ?? (ticket.estimated_time === null ? '' : String(ticket.estimated_time)),
    status: edits.status ?? ticket.status,
  };
  const changes = fieldChanges(ticket, edits);
  const addedCount = added.links.length + added.images.length;
  const isDirty = Object.keys(changes).length > 0 || removed.size > 0 || addedCount > 0;

  const setField = <K extends keyof Edits>(field: K, value: Edits[K]) => {
    setEdits((prev) => ({ ...prev, [field]: value }));
    setSaveError('');
  };

  const toggleRemoved = (attachmentId: number) => {
    setRemoved((prev) => {
      const next = new Set(prev);
      if (next.has(attachmentId)) next.delete(attachmentId);
      else next.add(attachmentId);
      return next;
    });
    setSaveError('');
  };

  const startEditing = () => setEditing(true);

  const discard = () => {
    setEdits({});
    setRemoved(new Set());
    setAdded(NO_ADDITIONS);
    setSaveError('');
    setEditing(false);
  };

  // One click saves everything. The requests are independent, so they run in parallel.
  // Promise.allSettled (not Promise.all) waits for every request and reports each one,
  // so after a partial failure only the parts that failed stay pending for a retry.
  const save = async () => {
    const problem = validate(changes, added);
    if (problem) {
      setSaveError(problem);
      return;
    }

    const ops: SaveOp[] = [];
    if (Object.keys(changes).length) {
      ops.push({ kind: 'fields', run: () => ticketsApi.update(ticket.id, changes) });
    }
    for (const attachmentId of removed) {
      ops.push({
        kind: 'remove',
        id: attachmentId,
        // 404 means it is already gone, which is what we wanted
        run: () =>
          ticketsApi.removeAttachment(ticket.id, attachmentId).catch((err: unknown) => {
            if (!(err instanceof ApiError && err.status === 404)) throw err;
          }),
      });
    }
    if (addedCount) ops.push({ kind: 'add', run: () => ticketsApi.addAttachments(ticket.id, added) });
    if (!ops.length) return;

    setSaving(true);
    setSaveError('');

    const results = await Promise.allSettled(ops.map((op) => op.run()));
    const failed = ops.filter((_, i) => results[i].status === 'rejected');
    const failedKinds = new Set(failed.map((op) => op.kind));

    // Clear what was saved; keep what failed so "Save changes" retries only that
    if (!failedKinds.has('fields')) setEdits({});
    setRemoved(new Set(failed.flatMap((op) => (op.kind === 'remove' ? [op.id] : []))));
    if (!failedKinds.has('add')) setAdded(NO_ADDITIONS);

    // Several requests changed the ticket, so read it once more for the final state
    try {
      setTicket(await ticketsApi.get(ticket.id));
    } catch (err) {
      toast.error((err as Error).message);
    }
    setSaving(false);

    if (!failed.length) {
      setEditing(false);
      const onlyStatus = ops.length === 1 && changes.status !== undefined && Object.keys(changes).length === 1;
      toast.success(
        onlyStatus
          ? `Status changed to ${STATUSES.find((s) => s.value === changes.status)?.label}`
          : 'Ticket updated'
      );
      return;
    }

    const reasons = [
      ...new Set(
        results.flatMap((r) => (r.status === 'rejected' ? [(r.reason as Error).message] : []))
      ),
    ];
    setSaveError(`${failed.length} of ${ops.length} changes could not be saved: ${reasons.join(' · ')}`);
  };

  const withToast = (fn: () => Promise<void>, success: string) => async () => {
    try {
      await fn();
      toast.success(success);
    } catch (err) {
      toast.error((err as Error).message);
      throw err;
    }
  };

  const summary = [
    ...Object.keys(changes).map((field) => (field === 'estimated_time' ? 'estimate' : field)),
    removed.size ? `${plural(removed.size, 'attachment')} to remove` : null,
    addedCount ? `${plural(addedCount, 'attachment')} to add` : null,
  ].filter(Boolean);

  const imageCount = ticket.attachments.filter((a) => a.type === 'image').length;
  const linkCount = ticket.attachments.length - imageCount;

  return (
    <Page>
      <BackLink to="/tickets">Back to tickets</BackLink>

      <PageHeader
        className="items-start"
        actions={
          isCreator && (
            <>
              {!editing && (
                <Button onClick={startEditing}>
                  <FontAwesomeIcon icon={faPen} />
                  Edit
                </Button>
              )}
              <Button variant="danger-outline" onClick={() => setDialog({ type: 'delete' })}>
                <FontAwesomeIcon icon={faTrash} />
                Delete
              </Button>
            </>
          )
        }
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className={ticketCodeClass}>{ticketCode(ticket.id)}</span>
            <StatusBadge status={ticket.status} />
            <span className="text-xs text-fg-3">Updated {timeAgo(ticket.updated_at)}</span>
          </div>
          {editing ? (
            <Input
              className="mt-2 h-11 text-2xl font-[650] max-sm:h-11"
              aria-label="Title"
              value={draft.title}
              onChange={(e) => setField('title', e.target.value)}
              disabled={saving}
            />
          ) : (
            <h1 className="mt-2 break-words">{ticket.title}</h1>
          )}
        </div>
      </PageHeader>

      <DetailSection
        className="pb-0"
        title={
          <>
            Attachments <CountPill>{ticket.attachments.length}</CountPill>
          </>
        }
        action={
          isCreator &&
          !editing && (
            <Button size="sm" onClick={startEditing}>
              <FontAwesomeIcon icon={faPlus} />
              Add
            </Button>
          )
        }
      >
        {editing ? (
          <div className="flex flex-col gap-4">
            {ticket.attachments.length > 0 && (
              <ul className="flex flex-col gap-2">
                {ticket.attachments.map((a) => (
                  <EditableAttachment
                    key={a.id}
                    attachment={a}
                    removed={removed.has(a.id)}
                    disabled={saving}
                    onToggle={() => toggleRemoved(a.id)}
                  />
                ))}
              </ul>
            )}
            <AttachmentPicker
              links={added.links}
              images={added.images}
              onChange={(value) => {
                setAdded(value);
                setSaveError('');
              }}
              onError={setSaveError}
            />
          </div>
        ) : ticket.attachments.length === 0 ? (
          isCreator ? (
            <button className={cn(dropzoneClass, 'py-8')} onClick={startEditing}>
              <FontAwesomeIcon icon={faCloudArrowUp} className="mb-1 text-[22px] text-primary" />
              <strong>Add images or links</strong>
              <span className="text-xs text-fg-3">Screenshots and related pages help whoever works on this ticket.</span>
            </button>
          ) : (
            <p className="text-xs leading-[1.6] text-fg-3">No images or links attached.</p>
          )
        ) : (
          <AttachmentGallery
            attachments={ticket.attachments}
            canRemove={isCreator}
            onRemove={(attachment) => {
              // Marks it for removal; it is removed on "Save changes"
              startEditing();
              if (!removed.has(attachment.id)) toggleRemoved(attachment.id);
            }}
          />
        )}
      </DetailSection>

      <div className="grid grid-cols-1 items-stretch gap-x-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col">
          <DetailSection title="Status">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Ticket status">
              {STATUSES.map((s) => {
                const active = draft.status === s.value;
                return (
                  <button
                    key={s.value}
                    role="radio"
                    aria-checked={active}
                    onClick={() => setField('status', s.value)}
                    disabled={saving || !canChangeStatus}
                    title={canChangeStatus ? undefined : 'Only the creator or an assignee can change the status'}
                    className={cn(
                      'flex h-[38px] items-center justify-center gap-2 rounded-sm border border-line-strong bg-surface px-2.5 text-sm font-[550] text-fg-2 transition-all duration-150',
                      'hover:not-disabled:border-(--c) hover:not-disabled:text-fg',
                      saving ? 'disabled:cursor-progress' : 'disabled:cursor-not-allowed disabled:opacity-60',
                      active &&
                      'border-(--c) bg-(--c-soft) text-(--c) ring-1 ring-(--c) ring-inset hover:not-disabled:text-(--c)',
                      tone[STATUS_TONE[s.value]]
                    )}
                  >
                    <span className="size-1.5 shrink-0 rounded-full bg-(--c)" />
                    {s.label}
                  </button>
                );
              })}
            </div>
          </DetailSection>

          <DetailSection title="Description">
            {editing ? (
              <Textarea
                aria-label="Description"
                rows={6}
                value={draft.description}
                onChange={(e) => setField('description', e.target.value)}
                disabled={saving}
              />
            ) : (
              <p className="whitespace-pre-wrap break-words text-lg leading-[1.7] text-fg">{ticket.description}</p>
            )}
          </DetailSection>
        </div>

        <aside className="flex min-w-0 flex-col lg:border-l lg:border-line lg:pl-8">
          <DetailSection title="Details">
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-md [&_dd]:m-0 [&_dd]:min-w-0 [&_dd]:text-right [&_dd]:font-medium [&_dd]:[overflow-wrap:anywhere] [&_dt]:self-center [&_dt]:text-fg-3">
              <dt>Estimate</dt>
              <dd>
                {editing ? (
                  <Input
                    inputSize="sm"
                    className="ml-auto max-w-[120px] text-right"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    placeholder="Hours"
                    aria-label="Estimated time in hours"
                    value={draft.estimated_time}
                    onChange={(e) => setField('estimated_time', e.target.value)}
                    disabled={saving}
                  />
                ) : (
                  formatHours(ticket.estimated_time)
                )}
              </dd>
              <dt>Created by</dt>
              <dd>{nameOf(ticket.created_by)}</dd>
              <dt>Created</dt>
              <dd>{formatDateTime(ticket.created_at)}</dd>
              <dt>Last updated</dt>
              <dd>{formatDateTime(ticket.updated_at)}</dd>
              <dt>Attachments</dt>
              <dd>
                <FontAwesomeIcon icon={faImage} className="text-fg-3" /> {imageCount}
                <span className="text-fg-3"> · </span>
                <FontAwesomeIcon icon={faLink} className="text-fg-3" /> {linkCount}
              </dd>
            </dl>
          </DetailSection>

          <DetailSection
            title="Assignees"
            action={
              <Button size="sm" onClick={() => setDialog({ type: 'assign' })}>
                <FontAwesomeIcon icon={faUserPlus} />
                Assign
              </Button>
            }
          >
            {ticket.assignees.length === 0 ? (
              <p className="text-xs leading-[1.6] text-fg-3">Nobody is working on this ticket yet.</p>
            ) : (
              <ul className="-mx-2 flex flex-col gap-1">
                {ticket.assignees.map((a) => (
                  <li key={a.id} className="flex items-center gap-2.5 rounded-sm p-2 hover:bg-surface-2">
                    <Avatar id={a.id} name={a.name} />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <strong className="truncate text-md font-[550]">{a.name}</strong>
                      <span className="truncate text-xs text-fg-3">
                        Assigned {timeAgo(a.assigned_at)}
                        {a.assigned_by ? ` by ${nameOf(a.assigned_by)}` : ''}
                      </span>
                    </div>
                    {isCreator && (
                      <IconButton
                        icon={faXmark}
                        size="sm"
                        onClick={() => setDialog({ type: 'unassign', user: a })}
                        aria-label={`Unassign ${a.name}`}
                        title="Unassign"
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </DetailSection>
        </aside>
        <ChatComponent ticketId={ticket.id} className="w-full max-h-[200px]" />
      </div>


      {/* Always on screen; Save is enabled once there is something to save */}
      <div
        role="region"
        aria-label="Save ticket"
        className={cn(
          'sticky bottom-4 z-20 flex animate-fade-in flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-lg border border-line bg-surface px-4 py-3 shadow-lg',
          isDirty && 'border-primary ring-1 ring-primary ring-inset'
        )}
      >
        <div className="flex min-w-0 flex-col gap-0.5">
          {saveError ? (
            <span className="flex items-start gap-2 text-md font-medium text-danger">
              <FontAwesomeIcon icon={faCircleExclamation} className="mt-0.5 shrink-0" />
              {saveError}
            </span>
          ) : isDirty ? (
            <>
              <strong>Unsaved changes</strong>
              <span className="text-xs text-fg-3">{summary.join(', ')}</span>
            </>
          ) : editing ? (
            <span className="text-fg-3">Editing. Make a change, then save.</span>
          ) : (
            <span className="text-fg-3">All changes saved</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {(editing || isDirty) && (
            <Button variant="ghost" onClick={discard} disabled={saving}>
              {isDirty ? 'Discard' : 'Cancel'}
            </Button>
          )}
          <Button variant="primary" onClick={save} disabled={!isDirty} loading={saving}>
            Save changes
          </Button>
        </div>
      </div>

      {dialog?.type === 'assign' && (
        <AssignModal
          ticketIds={[ticket.id]}
          users={users}
          alreadyAssigned={ticket.assignees.map((a) => a.id)}
          onClose={() => setDialog(null)}
          onAssigned={(_, user) => {
            setDialog(null);
            toast.success(`Assigned to ${user.name}`);
            load();
          }}
        />
      )}

      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title="Delete this ticket?"
          message={`“${ticket.title}” and its assignments will be removed. This cannot be undone from the app.`}
          confirmLabel="Delete ticket"
          danger
          onClose={() => setDialog(null)}
          onConfirm={withToast(async () => {
            await ticketsApi.remove(ticket.id);
            navigate('/tickets', { replace: true });
          }, 'Ticket deleted')}
        />
      )}

      {dialog?.type === 'unassign' && (
        <ConfirmDialog
          title="Remove assignee?"
          message={`${dialog.user.name} will no longer see this ticket.`}
          confirmLabel="Unassign"
          danger
          onClose={() => setDialog(null)}
          onConfirm={withToast(async () => {
            const userId = dialog.user.id;
            await ticketsApi.unassign(ticket.id, userId);
            setTicket((t) => (t ? { ...t, assignees: t.assignees.filter((a) => a.id !== userId) } : t));
          }, `${dialog.user.name} unassigned`)}
        />
      )}
    </Page>
  );
};

interface EditableAttachmentProps {
  attachment: Attachment;
  removed: boolean;
  disabled: boolean;
  onToggle: () => void;
}

/** Existing attachment row in edit mode, with Remove / Undo */
const EditableAttachment = ({ attachment: a, removed, disabled, onToggle }: EditableAttachmentProps) => {
  const fade = removed && 'line-through opacity-50';
  return (
    <li
      className={cn(
        'flex min-w-0 items-center gap-3 rounded-sm border border-line bg-surface px-2.5 py-2 transition-[opacity,background-color]',
        removed && 'border-danger/30 bg-danger-soft'
      )}
    >
      {a.type === 'image' ? (
        <img
          src={attachmentUrl(a)}
          alt=""
          className={cn('h-10 w-12 shrink-0 rounded-sm bg-surface-hover object-cover', fade)}
        />
      ) : (
        <span
          className={cn(
            'grid h-10 w-12 shrink-0 place-items-center rounded-sm bg-primary-soft text-primary-ink',
            fade
          )}
        >
          <FontAwesomeIcon icon={faLink} />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col text-md">
        <span className={cn('truncate', fade)}>{a.type === 'image' ? a.file_name : a.url}</span>
        <span className="text-xs text-fg-3">
          {removed ? 'Will be removed when you save' : a.type === 'image' ? formatBytes(a.size) : 'Link'}
        </span>
      </span>
      <Button size="sm" variant={removed ? 'secondary' : 'danger-outline'} onClick={onToggle} disabled={disabled}>
        <FontAwesomeIcon icon={removed ? faArrowRotateLeft : faTrash} />
        <span className="max-sm:hidden">{removed ? 'Undo' : 'Remove'}</span>
      </Button>
    </li>
  );
};

export default TicketDetailPage;
