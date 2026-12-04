// Shapes returned by the FastAPI backend (see serialize_* in the backend's main.py).
// Datetimes arrive as ISO strings without a timezone and are treated as UTC.

export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface User {
  id: number;
  name: string;
  email: string;
}

export interface Assignee extends User {
  assigned_by: number | null;
  assigned_at: string;
}

interface AttachmentBase {
  id: number;
  uploaded_by: number | null;
  created_at: string;
}

export interface ImageAttachment extends AttachmentBase {
  type: 'image';
  /** API path of the file, e.g. /attachments/12/file */
  url: string;
  file_name: string;
  content_type: string;
  size: number;
}

export interface LinkAttachment extends AttachmentBase {
  type: 'link';
  url: string;
  file_name: null;
  content_type: null;
  size: null;
}

export type Attachment = ImageAttachment | LinkAttachment;

export interface Ticket {
  id: number;
  title: string;
  description: string;
  status: TicketStatus;
  estimated_time: number | null;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  assignees: Assignee[];
  attachments: Attachment[];
}

/** Fields a PATCH /tickets/{id} may change (only the creator; assignees may only send status) */
export type TicketChanges = Partial<Pick<Ticket, 'title' | 'description' | 'status' | 'estimated_time'>>;

/** Links and image files picked in the UI, not yet uploaded */
export interface NewAttachments {
  links: string[];
  images: File[];
}

export interface NewTicketInput extends NewAttachments {
  title: string;
  description: string;
  estimated_time: number | null;
}

export interface AssignResult {
  message: string;
  assigned: number[];
  already_assigned: number[];
}

/** One changed field in a ticket notification, e.g. Status: Open -> Resolved */
export interface NotificationChange {
  field: string;
  label: string;
  /** Null when only "it changed" is shown (description, attachments) */
  from: string | null;
  to: string | null;
}

/** Stored notification for the signed-in user (GET /notifications, /ws/notification) */
export interface TicketNotification {
  id: number;
  ticket_id: number;
  ticket_title: string;
  /** Who made the change */
  actor: { id: number; name: string } | null;
  /** Readable summary, e.g. "changed status from Open to Resolved" */
  message: string;
  changes: NotificationChange[];
  created_at: string;
  read_at: string | null;
}
