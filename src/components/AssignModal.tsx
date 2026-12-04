import { useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { ticketsApi } from '../api/client';
import { cn } from '../lib/styles';
import type { AssignResult, User } from '../types';
import { Alert, Avatar, Button, EmptyState, IconInput, Modal } from './ui';

interface AssignModalProps {
  ticketIds: number[];
  users: User[];
  alreadyAssigned?: number[];
  onClose: () => void;
  onAssigned: (result: AssignResult, user: User) => void;
}

const AssignModal = ({ ticketIds, users, alreadyAssigned = [], onClose, onAssigned }: AssignModalProps) => {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<User | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  }, [users, query]);

  const handleAssign = async () => {
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      const result = await ticketsApi.assign(ticketIds, selected.id);
      onAssigned(result, selected);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  const count = ticketIds.length;

  return (
    <Modal
      title="Assign to a teammate"
      subtitle={count === 1 ? 'Choose who should work on this ticket.' : `Assign ${count} selected tickets.`}
      onClose={saving ? () => {} : onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleAssign} disabled={!selected} loading={saving}>
            Assign{selected ? ` to ${selected.name.split(' ')[0]}` : ''}
          </Button>
        </>
      }
    >
      {error && <Alert>{error}</Alert>}
      <IconInput
        icon={faMagnifyingGlass}
        wrapperClassName="flex-none"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by name or email"
        autoFocus
      />

      {filtered.length === 0 ? (
        <EmptyState title="No matching people" />
      ) : (
        <ul className="-mx-1.5 flex max-h-[340px] flex-col gap-1 overflow-y-auto px-1.5 py-0.5">
          {filtered.map((u) => {
            const isAssigned = alreadyAssigned.includes(u.id);
            const isSelected = selected?.id === u.id;
            return (
              <li key={u.id}>
                <button
                  type="button"
                  onClick={() => setSelected(u)}
                  disabled={isAssigned}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-md border border-transparent px-2.5 py-2 text-left transition-colors',
                    'hover:not-disabled:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50',
                    isSelected && 'border-primary bg-primary-soft hover:not-disabled:bg-primary-soft'
                  )}
                >
                  <Avatar id={u.id} name={u.name} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <strong className="font-[550]">{u.name}</strong>
                    <span className="text-xs text-fg-3">{u.email}</span>
                  </span>
                  {isAssigned && <span className="text-xs text-fg-3">Already assigned</span>}
                  {isSelected && <FontAwesomeIcon icon={faCheck} className="text-primary" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
};

export default AssignModal;
