import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { TicketStatus } from '../types';

/** Joins class names and lets later Tailwind classes override earlier ones (e.g. px-4 + px-2) */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

/* ---------------------------------------------------------
   Tones: one colour pair (--c, --c-soft) per status, role or chart series.
   Components read them with bg-(--c-soft), text-(--c), border-(--c)...
   --------------------------------------------------------- */

export type Tone = 'blue' | 'amber' | 'green' | 'slate' | 'violet' | 'red';

export const tone: Record<Tone, string> = {
  blue: '[--c:var(--color-blue)] [--c-soft:var(--color-blue-soft)]',
  amber: '[--c:var(--color-amber)] [--c-soft:var(--color-amber-soft)]',
  green: '[--c:var(--color-green)] [--c-soft:var(--color-green-soft)]',
  slate: '[--c:var(--color-slate)] [--c-soft:var(--color-slate-soft)]',
  violet: '[--c:var(--color-violet)] [--c-soft:var(--color-violet-soft)]',
  red: '[--c:var(--color-danger)] [--c-soft:var(--color-danger-soft)]',
};

export const STATUS_TONE: Record<TicketStatus, Tone> = {
  open: 'blue',
  in_progress: 'amber',
  resolved: 'green',
  closed: 'slate',
};


/* ---------------------------------------------------------
   Buttons
   --------------------------------------------------------- */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-outline';
export type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-white shadow-[var(--app-shadow-sm),inset_0_1px_0_rgb(255_255_255/0.12)] hover:not-disabled:bg-primary-hover',
  secondary: 'border-line-strong bg-surface text-fg shadow-sm hover:not-disabled:bg-surface-hover',
  ghost: 'bg-transparent text-fg-2 hover:not-disabled:bg-surface-hover hover:not-disabled:text-fg',
  danger: 'bg-danger text-white hover:not-disabled:bg-danger-hover',
  'danger-outline':
    'border-line-strong bg-surface text-danger hover:not-disabled:border-danger hover:not-disabled:bg-danger-soft',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-[30px] gap-1.5 px-2.5 text-[12.5px] max-sm:h-9',
  md: 'h-9 px-3.5 text-md max-sm:h-10',
  lg: 'h-[42px] px-3.5 text-base',
};

interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  className?: string;
}

/** Classes for anything that looks like a button: <button>, <Link> or <a> */
export const buttonClass = ({ variant = 'secondary', size = 'md', block, className }: ButtonStyleOptions = {}) =>
  cn(
    'inline-flex cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-sm border border-transparent font-[550]',
    'transition-[background-color,border-color,color,box-shadow] duration-150',
    'disabled:cursor-not-allowed disabled:opacity-55',
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    block && 'w-full',
    className
  );

export const iconButtonClass = (size: 'sm' | 'md' = 'md', className?: string) =>
  cn(
    'inline-grid shrink-0 cursor-pointer place-items-center rounded-sm bg-transparent text-fg-3 transition-colors hover:bg-surface-hover hover:text-fg',
    size === 'sm' ? 'size-[26px] text-xs max-sm:size-[34px]' : 'size-8',
    className
  );

/* ---------------------------------------------------------
   Form controls
   --------------------------------------------------------- */

export const inputClass = (size: 'sm' | 'md' = 'md', className?: string) =>
  cn(
    'w-full rounded-sm border border-line-strong bg-surface px-3 text-fg shadow-sm transition-[border-color,box-shadow] duration-150',
    'placeholder:text-fg-3/80 focus:border-primary focus:outline-none focus:ring-3 focus:ring-ring',
    'disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-fg-3',
    // 16px inputs on phones stop iOS Safari from zooming on focus
    size === 'sm' ? 'h-8 text-sm max-sm:h-[38px] max-sm:text-[15px]' : 'h-[38px] text-base max-sm:h-[42px] max-sm:text-[16px]',
    className
  );

export const labelClass = 'text-sm font-[550] text-fg-2';

/* ---------------------------------------------------------
   Avatars (colours are set per user in <Avatar>)
   --------------------------------------------------------- */

const AVATAR_SIZES = {
  sm: 'size-[26px] text-[10.5px]',
  md: 'size-[34px] text-[12.5px]',
};

export type AvatarSize = keyof typeof AVATAR_SIZES;

export const avatarBaseClass = (size: AvatarSize = 'md') =>
  cn('inline-grid shrink-0 place-items-center rounded-full font-semibold tracking-[0.02em]', AVATAR_SIZES[size]);

/* ---------------------------------------------------------
   Layout pieces shared by several pages
   --------------------------------------------------------- */

export const panelClass = (flush = false, className?: string) =>
  cn(
    'min-w-0 rounded-lg border border-line bg-surface shadow-sm',
    flush ? 'overflow-hidden' : 'p-5 max-sm:p-4',
    className
  );

export const panelHeaderClass = 'mb-3.5 flex items-center justify-between gap-3';

/** Small uppercase label used for section headings */
export const eyebrowClass = 'text-xs font-semibold uppercase tracking-[0.06em] text-fg-3';

export const ticketCodeClass = 'whitespace-nowrap font-mono text-xs text-fg-3';

export const rowLinkClass = 'font-[550] text-fg hover:text-primary-ink hover:underline';

export const checkboxClass = 'm-0 size-4 cursor-pointer accent-primary';

/* ---------------------------------------------------------
   Tables. Below the sm breakpoint every row becomes a card laid out with
   grid areas: check | main | action on top, status | assignees underneath.
   --------------------------------------------------------- */

export type TableVariant = 'panel' | 'list';

export const tableStyles = (variant: TableVariant) => {
  const list = variant === 'list';
  return {
    wrap: cn('overflow-x-auto', list && 'mt-1'),
    table: 'block w-full border-collapse text-md sm:table',
    thead: 'hidden sm:table-header-group',
    tbody: cn('block sm:table-row-group', !list && 'sm:[&>tr:last-child>td]:border-b-0'),
    th: cn(
      'whitespace-nowrap border-b border-line text-left font-semibold text-fg-3',
      list ? 'px-3 py-3 text-2xs uppercase tracking-[0.05em] first:pl-1 last:pr-1' : 'bg-surface-2 px-4 py-2.5 text-xs'
    ),
    tr: cn(
      "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 border-b border-line [grid-template-areas:'check_main_action'_'check_status_assignees']",
      'sm:table-row sm:border-0 sm:p-0',
      list ? 'px-1 py-3.5 hover:bg-surface-hover' : 'px-4 py-3.5 last:border-b-0 hover:bg-surface-2'
    ),
    td: cn(
      'block min-w-0 sm:table-cell sm:border-b sm:border-line sm:align-middle',
      list ? 'sm:px-3 sm:py-3.5 sm:first:pl-1 sm:last:pr-1' : 'sm:px-4 sm:py-3'
    ),
  };
};

/** Where each cell sits in the phone card layout */
export const cellArea = {
  check: '[grid-area:check] self-start pt-0.5 sm:w-11 sm:pr-0',
  main: '[grid-area:main]',
  /** Main cell when the row has no action button: it takes the action column too */
  mainWide: '[grid-area:main] col-[2/4]',
  action: '[grid-area:action] sm:w-[1%] sm:whitespace-nowrap sm:text-right',
  status: '[grid-area:status]',
  assignees: '[grid-area:assignees] justify-self-end',
  /** Desktop-only cells */
  hideSm: 'hidden sm:table-cell',
  hideMd: 'hidden lg:table-cell',
};
