import type {
  AssignResult,
  Attachment,
  NewAttachments,
  NewTicketInput,
  Ticket,
  TicketChanges,
  TicketNotification,
  TicketStatus,
  User,
} from '../types';

export const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface ValidationIssue {
  loc?: (string | number)[];
  msg: string;
}

interface ErrorBody {
  detail?: string | ValidationIssue[];
  message?: string;
}

// FastAPI returns `detail` as a string, or as a list of validation errors
const extractMessage = (body: ErrorBody | null, fallback: string): string => {
  const detail = body?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((d) => {
        const field = Array.isArray(d.loc) ? d.loc[d.loc.length - 1] : null;
        return typeof field === 'string' ? `${field}: ${d.msg}` : d.msg;
      })
      .join(', ');
  }
  return body?.message || fallback;
};

type Query = Record<string, string | number | null | undefined>;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  /** Sent as JSON */
  body?: unknown;
  /** Sent as multipart/form-data (file uploads) */
  form?: FormData;
  query?: Query;
}

async function request<T>(path: string, { method = 'GET', body, form, query }: RequestOptions = {}): Promise<T> {
  let url = `${API_URL}${path}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
    }
    if (params.size) url += `?${params}`;
  }

  const headers: Record<string, string> = {};
  const options: RequestInit = { method, credentials: 'include', headers };
  if (form) {
    options.body = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(url, options);
  } catch {
    throw new ApiError('Cannot reach the server. Is the backend running?', 0);
  }

  const data: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    // Cookie expired or missing: let the auth layer sign the user out
    if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/me')) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    throw new ApiError(extractMessage(data as ErrorBody | null, `Request failed (${res.status})`), res.status);
  }

  return data as T;
}

interface MessageResponse {
  message: string;
}

const buildAttachmentForm = (form: FormData, { links = [], images = [] }: Partial<NewAttachments>) => {
  links.filter(Boolean).forEach((link) => form.append('links', link));
  images.forEach((file) => form.append('images', file));
  return form;
};

export const authApi = {
  me: () => request<User>('/auth/me'),
  login: (email: string, password: string) =>
    request<{ user: User }>('/auth/login', { method: 'POST', body: { email, password } }),
  register: (name: string, email: string, password: string) =>
    request<{ user: User }>('/auth/register', { method: 'POST', body: { name, email, password } }),
  logout: () => request<MessageResponse>('/auth/logout', { method: 'POST' }),
  googleLoginUrl: `${API_URL}/auth/google/login`,
};

export const ticketsApi = {
  /** Tickets assigned to the signed-in user */
  assignedToMe: (status?: TicketStatus) =>
    request<{ tickets: Ticket[] }>('/tickets/assigned-to-me', { query: { status } }).then((d) => d.tickets),
  /** Tickets the signed-in user created or assigned to someone else */
  assignedByMe: (status?: TicketStatus) =>
    request<{ tickets: Ticket[] }>('/tickets/assigned-by-me', { query: { status } }).then((d) => d.tickets),
  get: (id: number | string) => request<{ ticket: Ticket }>(`/tickets/${id}`).then((d) => d.ticket),
  create: ({ title, description, estimated_time, links, images }: NewTicketInput) => {
    const form = new FormData();
    form.append('title', title);
    form.append('description', description);
    if (estimated_time !== null) form.append('estimated_time', String(estimated_time));
    buildAttachmentForm(form, { links, images });
    return request<{ ticket: Ticket }>('/tickets', { method: 'POST', form }).then((d) => d.ticket);
  },
  update: (id: number, changes: TicketChanges) =>
    request<{ ticket: Ticket }>(`/tickets/${id}`, { method: 'PATCH', body: changes }).then((d) => d.ticket),
  remove: (id: number) => request<MessageResponse>(`/tickets/${id}`, { method: 'DELETE' }),
  addAttachments: (id: number, payload: NewAttachments) =>
    request<{ ticket: Ticket }>(`/tickets/${id}/attachments`, {
      method: 'POST',
      form: buildAttachmentForm(new FormData(), payload),
    }).then((d) => d.ticket),
  removeAttachment: (id: number, attachmentId: number) =>
    request<MessageResponse>(`/tickets/${id}/attachments/${attachmentId}`, { method: 'DELETE' }),
  assign: (ticketIds: number[], userId: number) =>
    request<AssignResult>('/assign-tickets', {
      method: 'POST',
      body: { ticket_id: ticketIds, to_user_id: userId },
    }),
  unassign: (id: number, userId: number) =>
    request<MessageResponse>(`/tickets/${id}/assignees/${userId}`, { method: 'DELETE' }),
};

export const usersApi = {
  list: () => request<{ users: User[] }>('/users').then((d) => d.users),
};

export const notificationsApi = {
  list: (limit = 50) =>
    request<{ notifications: TicketNotification[]; unread_count: number }>('/notifications', { query: { limit } }),
  markRead: (id: number) => request<MessageResponse>(`/notifications/${id}/read`, { method: 'POST' }),
  markAllRead: () => request<MessageResponse>('/notifications/read-all', { method: 'POST' }),
};

/** WebSocket URL for an API path. Goes through the same /api proxy, so the login cookie is sent */
export const socketUrl = (path: string) => {
  const url = new URL(`${API_URL}${path}`, window.location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
};

/** Image files are served by the API (behind auth); links point straight at their URL */
export const attachmentUrl = (attachment: Attachment) =>
  attachment.type === 'image' ? `${API_URL}${attachment.url}` : attachment.url;
