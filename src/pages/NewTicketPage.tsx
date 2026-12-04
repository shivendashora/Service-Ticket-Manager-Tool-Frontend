import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUserSlash } from '@fortawesome/free-solid-svg-icons';
import { ticketsApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useUsers } from '../hooks/useUsers';
import AttachmentPicker, { validateAttachments } from '../components/AttachmentPicker';
import { Alert, Avatar, BackLink, Button, Field, Input, Page, PageHeader, Select, Textarea } from '../components/ui';
import { avatarBaseClass, buttonClass, cn, panelClass, panelHeaderClass } from '../lib/styles';
import { ticketCode } from '../utils/format';
import type { NewAttachments, Ticket } from '../types';

interface TicketForm {
  title: string;
  description: string;
  estimated_time: string;
}

const Section = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <section className={panelClass()}>
    <header className={panelHeaderClass}>
      <div>
        <h2>{title}</h2>
        {hint && <p className="text-xs text-fg-3">{hint}</p>}
      </div>
    </header>
    {children}
  </section>
);

const Required = () => <span className="text-danger">*</span>;

const NewTicketPage = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { users, loading: usersLoading } = useUsers();

  const [values, setValues] = useState<TicketForm>({ title: '', description: '', estimated_time: '' });
  const [assigneeId, setAssigneeId] = useState('');
  const [attachments, setAttachments] = useState<NewAttachments>({ links: [], images: [] });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set =
    (field: keyof TicketForm) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues((v) => ({ ...v, [field]: e.target.value }));
  const assignee = users.find((u) => String(u.id) === assigneeId);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    const title = values.title.trim();
    const description = values.description.trim();
    if (!title || !description) {
      setError('Title and description are required.');
      return;
    }
    const estimate = values.estimated_time === '' ? null : Number(values.estimated_time);
    if (estimate !== null && (!Number.isInteger(estimate) || estimate < 0)) {
      setError('Estimated time must be a whole number of hours.');
      return;
    }
    const attachmentError = validateAttachments(attachments);
    if (attachmentError) {
      setError(attachmentError);
      return;
    }

    setSaving(true);
    let ticket: Ticket;
    try {
      ticket = await ticketsApi.create({ title, description, estimated_time: estimate, ...attachments });
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // The ticket exists now, so an assignment failure shouldn't keep the user on this page
    if (assignee) {
      try {
        await ticketsApi.assign([ticket.id], assignee.id);
      } catch (err) {
        toast.error(`Ticket created, but assigning failed: ${(err as Error).message}`);
      }
    }

    toast.success(`Ticket ${ticketCode(ticket.id)} created${assignee ? ` and assigned to ${assignee.name}` : ''}`);
    navigate(`/tickets/${ticket.id}`, { replace: true });
  };

  return (
    <Page>
      <BackLink to="/tickets">Back to tickets</BackLink>

      <PageHeader
        title="New ticket"
        description="Describe the issue, add any screenshots or links, and choose who should handle it."
      />

      {error && <Alert>{error}</Alert>}

      <form
        className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Details" hint="What is the problem?">
            <div className="flex flex-col gap-4">
              <Field
                htmlFor="t-title"
                label={
                  <>
                    Title <Required />
                  </>
                }
              >
                <Input
                  id="t-title"
                  value={values.title}
                  onChange={set('title')}
                  placeholder="e.g. Customer cannot reset password"
                  maxLength={200}
                  autoFocus
                  required
                />
              </Field>
              <Field
                htmlFor="t-desc"
                label={
                  <>
                    Description <Required />
                  </>
                }
              >
                <Textarea
                  id="t-desc"
                  rows={8}
                  value={values.description}
                  onChange={set('description')}
                  placeholder="Steps to reproduce, what the customer expected, and what happened instead."
                  required
                />
              </Field>
            </div>
          </Section>

          <Section title="Attachments" hint="Optional screenshots and related links.">
            <AttachmentPicker
              links={attachments.links}
              images={attachments.images}
              onChange={setAttachments}
              onError={setError}
            />
          </Section>
        </div>

        <aside className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-6">
          <Section title="Assignment">
            <div className="flex flex-col gap-4">
              <Field label="Assign to" htmlFor="t-assignee">
                <Select
                  id="t-assignee"
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  disabled={usersLoading}
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="flex min-w-0 items-center gap-2.5 rounded-md border border-dashed border-line-strong bg-surface-2 px-3 py-2.5">
                {assignee ? (
                  <>
                    <Avatar id={assignee.id} name={assignee.name} />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <strong className="truncate text-md font-[550]">{assignee.name}</strong>
                      <span className="truncate text-xs text-fg-3">{assignee.email}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <span className={cn(avatarBaseClass(), 'bg-surface-hover text-fg-3')}>
                      <FontAwesomeIcon icon={faUserSlash} />
                    </span>
                    <span className="text-xs text-fg-3">No one yet. You can assign it later too.</span>
                  </>
                )}
              </div>

              <Field label="Estimated time (hours)" htmlFor="t-est">
                <Input
                  id="t-est"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  value={values.estimated_time}
                  onChange={set('estimated_time')}
                  placeholder="e.g. 4"
                />
              </Field>
            </div>
          </Section>

          {/* Sticks to the bottom of the screen on phones so the submit button is always reachable */}
          <div className="flex justify-end gap-2 max-sm:sticky max-sm:bottom-0 max-sm:z-5 max-sm:-mx-4 max-sm:border-t max-sm:border-line max-sm:bg-surface max-sm:px-4 max-sm:pt-3 max-sm:pb-[calc(12px+env(safe-area-inset-bottom))]">
            <Link to="/tickets" className={buttonClass({ variant: 'ghost' })}>
              Cancel
            </Link>
            <Button type="submit" variant="primary" className="flex-1" loading={saving}>
              Create ticket
            </Button>
          </div>
        </aside>
      </form>
    </Page>
  );
};

export default NewTicketPage;
