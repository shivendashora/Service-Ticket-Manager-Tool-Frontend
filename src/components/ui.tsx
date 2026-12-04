import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faCircleExclamation,
  faXmark,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import {
  STATUS_TONE,
  avatarBaseClass,
  buttonClass,
  cn,
  iconButtonClass,
  inputClass,
  labelClass,
  tone,
  type AvatarSize,
  type ButtonSize,
  type ButtonVariant,
} from '../lib/styles';
import { initials, statusLabel } from '../utils/format';
import type { TicketStatus } from '../types';

/* =========================================================
   Feedback
   ========================================================= */

const SPINNER_SIZES = {
  sm: 'size-3.5',
  md: 'size-5',
  lg: 'size-7 border-3 text-primary',
};

export const Spinner = ({ size = 'md' }: { size?: keyof typeof SPINNER_SIZES }) => (
  <span
    className={cn(
      'inline-block shrink-0 animate-spin-fast rounded-full border-2 border-current border-r-transparent',
      SPINNER_SIZES[size]
    )}
    aria-label="Loading"
  />
);

export const FullPageSpinner = () => (
  <div className="grid min-h-screen place-items-center">
    <Spinner size="lg" />
  </div>
);

export const Alert = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div
    role="alert"
    className={cn(
      'mb-1 flex items-start gap-2.5 rounded-sm border border-danger/25 bg-danger-soft px-3 py-2.5 text-sm text-danger',
      className
    )}
  >
    <FontAwesomeIcon icon={faCircleExclamation} className="mt-0.5 shrink-0" />
    <span>{children}</span>
  </div>
);

interface EmptyStateProps {
  icon?: IconDefinition;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export const EmptyState = ({ icon, title, children, action, className }: EmptyStateProps) => (
  <div className={cn('flex flex-col items-center gap-2 px-6 py-12 text-center', className)}>
    {icon && (
      <div className="mb-1 grid size-12 place-items-center rounded-xl bg-surface-hover text-[20px] text-fg-3">
        <FontAwesomeIcon icon={icon} />
      </div>
    )}
    <h3>{title}</h3>
    {children && <p className="max-w-[360px] text-fg-3">{children}</p>}
    {action && <div className="mt-2">{action}</div>}
  </div>
);

/* =========================================================
   Badges and avatars
   ========================================================= */

const badgeClass =
  'inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full bg-(--c-soft) px-2 text-xs font-[550] text-(--c)';

export const StatusBadge = ({ status }: { status: TicketStatus }) => (
  <span className={cn(badgeClass, tone[STATUS_TONE[status]])}>
    <span className="size-1.5 shrink-0 rounded-full bg-current" />
    {statusLabel(status)}
  </span>
);

export const CountPill = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span
    className={cn(
      'ml-1 inline-grid h-5 min-w-[22px] place-items-center rounded-full bg-surface-hover px-1.5 align-middle text-2xs font-semibold normal-case tracking-normal text-fg-2',
      className
    )}
  >
    {children}
  </span>
);

// Stable colour per user so avatars are recognisable across pages
const AVATAR_HUES = [210, 262, 330, 24, 160, 190, 290, 45];

interface AvatarProps {
  name: string;
  id?: number;
  size?: AvatarSize;
  className?: string;
}

export const Avatar = ({ name, id, size = 'md', className }: AvatarProps) => {
  const hue = AVATAR_HUES[(id ?? name.length) % AVATAR_HUES.length];
  return (
    <span
      className={cn(
        avatarBaseClass(size),
        'bg-[hsl(var(--avatar-hue)_80%_92%)] text-[hsl(var(--avatar-hue)_60%_32%)]',
        'dark:bg-[hsl(var(--avatar-hue)_35%_24%)] dark:text-[hsl(var(--avatar-hue)_85%_82%)]',
        className
      )}
      style={{ '--avatar-hue': hue } as CSSProperties}
      title={name}
    >
      {initials(name)}
    </span>
  );
};

export const AvatarStack = ({ users, max = 3 }: { users: { id: number; name: string }[]; max?: number }) => {
  if (!users.length) return <span className="text-fg-3">Unassigned</span>;
  const ring = 'ring-2 ring-surface not-first:-ml-[7px]';
  return (
    <span className="inline-flex items-center" title={users.map((u) => u.name).join(', ')}>
      {users.slice(0, max).map((u) => (
        <Avatar key={u.id} id={u.id} name={u.name} size="sm" className={ring} />
      ))}
      {users.length > max && (
        <span className={cn(avatarBaseClass('sm'), 'bg-surface-hover text-fg-2', ring)}>+{users.length - max}</span>
      )}
    </span>
  );
};

/* =========================================================
   Buttons and form controls
   ========================================================= */

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  /** Shows a spinner and disables the button */
  loading?: boolean;
}

export const Button = ({
  variant,
  size,
  block,
  loading,
  className,
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps) => (
  <button
    type={type}
    className={buttonClass({ variant, size, block, className })}
    disabled={disabled || loading}
    {...props}
  >
    {loading && <Spinner size="sm" />}
    {children}
  </button>
);

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconDefinition;
  size?: 'sm' | 'md';
  /** Required: icon-only buttons need an accessible name */
  'aria-label': string;
}

export const IconButton = ({ icon, size = 'md', className, type = 'button', ...props }: IconButtonProps) => (
  <button type={type} className={iconButtonClass(size, className)} {...props}>
    <FontAwesomeIcon icon={icon} />
  </button>
);

interface FieldProps {
  label: ReactNode;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}

export const Field = ({ label, htmlFor, children, className }: FieldProps) => (
  <div className={cn('flex min-w-0 flex-1 flex-col gap-1.5', className)}>
    <label htmlFor={htmlFor} className={labelClass}>
      {label}
    </label>
    {children}
  </div>
);

type ControlSize = 'sm' | 'md';

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  inputSize?: ControlSize;
}

export const Input = ({ inputSize, className, ...props }: InputProps) => (
  <input className={inputClass(inputSize, className)} {...props} />
);

export const Textarea = ({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea
    className={inputClass(
      'md',
      cn('h-auto min-h-[100px] resize-y py-2.5 leading-[1.55] max-sm:h-auto', className)
    )}
    {...props}
  />
);

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  inputSize?: ControlSize;
}

export const Select = ({ inputSize, className, children, ...props }: SelectProps) => (
  <select className={inputClass(inputSize, cn('select-chevron cursor-pointer pr-8', className))} {...props}>
    {children}
  </select>
);

interface IconInputProps extends InputProps {
  icon: IconDefinition;
  /** Classes for the wrapper (width, margins); className goes to the <input> */
  wrapperClassName?: string;
}

/** Text input with a leading icon, e.g. search boxes */
export const IconInput = ({ icon, wrapperClassName, className, ...props }: IconInputProps) => (
  <div className={cn('relative min-w-0 flex-1', wrapperClassName)}>
    <FontAwesomeIcon
      icon={icon}
      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-fg-3"
    />
    <Input className={cn('pl-[34px]', className)} {...props} />
  </div>
);

/* =========================================================
   Page scaffolding
   ========================================================= */

export const Page = ({ children }: { children: ReactNode }) => (
  <div className="flex animate-fade-in flex-col gap-6 max-sm:gap-5">{children}</div>
);

interface PageHeaderProps {
  title?: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  /** Replaces title/description/eyebrow with custom content */
  children?: ReactNode;
  className?: string;
}

export const PageHeader = ({ title, description, eyebrow, actions, children, className }: PageHeaderProps) => (
  <header className={cn('flex flex-wrap items-end justify-between gap-4', className)}>
    {children ?? (
      <div>
        {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-[0.06em] text-fg-3">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="mt-1 text-fg-3">{description}</p>}
      </div>
    )}
    {actions && <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:flex-1">{actions}</div>}
  </header>
);

export const BackLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link
    to={to}
    className="-mb-3 inline-flex w-fit items-center gap-2 text-sm font-medium text-fg-3 hover:text-fg"
  >
    <FontAwesomeIcon icon={faArrowLeft} />
    {children}
  </Link>
);

/* =========================================================
   Tabs: "pill" inside panels, "underline" for page-level lists
   ========================================================= */

interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface TabsProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'pill' | 'underline';
}

export function Tabs<T extends string>({ items, value, onChange, variant = 'pill' }: TabsProps<T>) {
  const underline = variant === 'underline';
  return (
    <div
      role="tablist"
      className={cn(
        'flex overflow-x-auto [scrollbar-width:none]',
        underline ? 'gap-5 self-stretch max-sm:gap-4' : 'gap-1'
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium text-fg-2 transition-colors',
              underline
                ? '-mb-px h-[42px] border-b-2 border-transparent px-0.5 hover:border-line-strong hover:text-fg'
                : 'h-8 rounded-sm px-3 hover:bg-surface-hover hover:text-fg',
              active && 'font-semibold',
              active &&
                (underline
                  ? 'border-primary text-fg hover:border-primary'
                  : 'bg-primary-soft text-primary-ink hover:bg-primary-soft hover:text-primary-ink')
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.5 text-2xs font-semibold tabular-nums',
                  active
                    ? underline
                      ? 'bg-primary-soft text-primary-ink'
                      : 'bg-surface text-primary-ink'
                    : 'bg-surface-hover text-fg-3'
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* =========================================================
   Dialogs
   ========================================================= */

type ModalSize = 'sm' | 'md' | 'lg' | 'xl';

const MODAL_SIZES: Record<ModalSize, string> = {
  // Small dialogs slide up from the bottom on phones; the rest become full-screen sheets
  sm: 'max-w-[420px] max-sm:self-end max-sm:rounded-t-lg',
  md: 'max-w-[560px] max-sm:h-dvh',
  lg: 'max-w-[780px] max-sm:h-dvh',
  xl: 'max-w-[min(1100px,100%)] max-sm:h-dvh',
};

interface ModalProps {
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
}

export const Modal = ({ title, subtitle, onClose, children, footer, size = 'md' }: ModalProps) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('overflow-hidden');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('overflow-hidden');
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-80 grid animate-fade-in place-items-center overflow-y-auto bg-slate-900/50 p-6 backdrop-blur-[2px] max-sm:place-items-stretch max-sm:p-0"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'flex max-h-[calc(100vh-48px)] w-full animate-pop-in flex-col rounded-lg border border-line bg-surface shadow-lg',
          'max-sm:max-h-none max-sm:max-w-none max-sm:animate-sheet-in max-sm:rounded-none max-sm:border-0',
          MODAL_SIZES[size]
        )}
      >
        <header className="flex items-start justify-between gap-4 px-5 pt-5">
          <div className="min-w-0">
            <h2 className="text-xl">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-fg-3">{subtitle}</p>}
          </div>
          <IconButton icon={faXmark} onClick={onClose} aria-label="Close" />
        </header>
        <div
          className={cn(
            'flex flex-col gap-3.5 overflow-y-auto max-sm:flex-1',
            size === 'xl' ? 'mt-[18px] p-0' : 'px-5 pt-[18px] pb-5'
          )}
        >
          {children}
        </div>
        {footer && (
          <footer className="flex justify-end gap-2 rounded-b-lg border-t border-line bg-surface-2 px-5 py-3.5 max-sm:rounded-none max-sm:pb-[calc(14px+env(safe-area-inset-bottom))] max-sm:*:flex-1">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
};

interface ConfirmDialogProps {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  /** Throw to keep the dialog open (e.g. after showing an error toast) */
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

export const ConfirmDialog = ({ title, message, confirmLabel = 'Confirm', danger, onConfirm, onClose }: ConfirmDialogProps) => {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } catch {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={title}
      onClose={busy ? () => {} : onClose}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={handleConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="leading-[1.6] text-fg-2 [overflow-wrap:anywhere]">{message}</p>
    </Modal>
  );
};
