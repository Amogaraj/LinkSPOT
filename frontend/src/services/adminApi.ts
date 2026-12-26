import { ensureCsrfCookie, getFirebaseAuthHeader } from './authApi';

const API_BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '');

async function adminFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const bearerHeader = await getFirebaseAuthHeader();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...bearerHeader,
    ...((options.headers as Record<string, string>) || {}),
  };

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrf = await ensureCsrfCookie();
    if (csrf) headers['X-CSRFToken'] = csrf;
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || 'Owner request failed');
  }
  return data as T;
}

export interface AdminOverview {
  stats: {
    total_users: number;
    total_submissions: number;
    approved_websites: number;
    pending_websites: number;
    rejected_websites: number;
    total_reviews: number;
    reported_websites: number;
    outbound_clicks: number;
  };
  top_websites: {
    id: number;
    name: string;
    domain: string;
    outbound_clicks_count: number;
  }[];
  category_breakdown: {
    name: string;
    total: number;
  }[];
  recent_logs: {
    id: number;
    admin_username: string;
    action_type: string;
    target_type: string;
    target_id: number | null;
    summary: string;
    created_at: string;
  }[];
}

export interface AdminWebsiteRow {
  id: number;
  name: string;
  slug: string;
  url: string;
  domain: string;
  category_id: number;
  category_name: string;
  subcategory: string;
  short_description: string;
  country: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  admin_feedback: string;
  is_verified: boolean;
  is_featured: boolean;
  outbound_clicks_count: number;
  average_rating: number | null;
  review_count: number;
  submitted_by: string | null;
  submitted_by_email: string | null;
  created_at: string;
}

export interface AdminUserRow {
  id: number;
  username: string;
  email: string;
  full_name: string;
  bio: string;
  avatar_url: string | null;
  role: 'user' | 'owner';
  auth_provider: string;
  email_verified: boolean;
  is_active: boolean;
  is_staff: boolean;
  submissions_count: number;
  approved_count: number;
  reviews_count: number;
  date_joined: string;
}

export interface AdminUserDetailResponse {
  user: {
    id: number;
    username: string;
    email: string;
    full_name: string;
    bio: string;
    avatar_url: string | null;
    role: 'user' | 'owner';
    auth_provider: string;
    email_verified: boolean;
    is_active: boolean;
    date_joined: string;
  };
  submission_stats: {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
  };
  submissions: {
    id: number;
    name: string;
    slug: string;
    url: string;
    category_name: string;
    status: string;
    created_at: string;
  }[];
  reviews: {
    id: number;
    website_name: string;
    website_slug: string;
    rating: number;
    title: string;
    body: string;
    created_at: string;
  }[];
  bookmarks: {
    id: number;
    name: string;
    slug: string;
    category_name: string;
  }[];
  recent_activity: {
    website_name: string;
    website_slug: string;
    viewed_at: string;
  }[];
  audit_logs: {
    id: number;
    field_name: string;
    previous_value: string;
    new_value: string;
    owner_username: string;
    created_at: string;
  }[];
}

export interface UserAuditLogRow {
  id: number;
  target_username: string;
  target_email: string;
  owner_username: string;
  field_name: string;
  previous_value: string;
  new_value: string;
  created_at: string;
}

export interface AdminReviewRow {
  id: number;
  website_name: string;
  website_slug: string;
  author_username: string;
  rating: number;
  title: string;
  body: string;
  created_at: string;
}

export interface AdminReportRow {
  id: number;
  website_id: number;
  website_name: string;
  review_id: number | null;
  reporter: string;
  reason: string;
  details: string;
  status: string;
  created_at: string;
}

export interface AdminCategoryRow {
  id: number;
  name: string;
  slug: string;
  icon_name: string;
  is_active: boolean;
  website_count: number;
}

export const fetchAdminOverview = () => adminFetch<AdminOverview>('/admin/overview/');
export const fetchAdminWebsites = (statusFilter = '') =>
  adminFetch<{ results: AdminWebsiteRow[] }>(
    `/admin/websites/${statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ''}`
  );
export const updateAdminWebsite = (
  id: number,
  payload: Partial<{
    status: string;
    is_verified: boolean;
    is_featured: boolean;
    admin_feedback: string;
    name: string;
    url: string;
    category_id: number;
    subcategory: string;
    short_description: string;
    country: string;
  }>
) =>
  adminFetch(`/admin/websites/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const deleteAdminWebsite = (id: number) =>
  adminFetch<{ detail: string }>(`/admin/websites/${id}/`, { method: 'DELETE' });

export const fetchAdminUsers = (params?: {
  q?: string;
  role?: string;
  status?: string;
  sort?: string;
}) => {
  const search = new URLSearchParams();
  if (params?.q) search.set('q', params.q);
  if (params?.role) search.set('role', params.role);
  if (params?.status) search.set('status', params.status);
  if (params?.sort) search.set('sort', params.sort);
  const qs = search.toString();
  return adminFetch<{ results: AdminUserRow[] }>(`/admin/users/${qs ? `?${qs}` : ''}`);
};

export const fetchAdminUserDetail = (id: number) =>
  adminFetch<AdminUserDetailResponse>(`/admin/users/${id}/`);

export const updateAdminUser = (id: number, payload: { is_active: boolean }) =>
  adminFetch(`/admin/users/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export async function updateAdminUserProfile(id: number, formData: FormData) {
  const [csrf, bearerHeader] = await Promise.all([
    ensureCsrfCookie(),
    getFirebaseAuthHeader(),
  ]);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...bearerHeader,
  };
  if (csrf) headers['X-CSRFToken'] = csrf;
  const res = await fetch(`${API_BASE}/admin/users/${id}/`, {
    method: 'PATCH',
    credentials: 'include',
    headers,
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || 'Could not update user profile');
  return data;
}

export const fetchUserAuditLogs = () =>
  adminFetch<{ results: UserAuditLogRow[] }>('/admin/user-audit-logs/');

export const fetchAdminReviews = () =>
  adminFetch<{ results: AdminReviewRow[] }>('/admin/reviews/');
export const deleteAdminReview = (id: number) =>
  adminFetch(`/admin/reviews/${id}/`, { method: 'DELETE' });

export const fetchAdminReports = () =>
  adminFetch<{ results: AdminReportRow[] }>('/admin/reports/');
export const updateAdminReport = (id: number, status: string) =>
  adminFetch(`/admin/reports/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

export const fetchAdminCategories = () =>
  adminFetch<{ results: AdminCategoryRow[] }>('/admin/categories/');
export const createAdminCategory = (payload: { name: string; description?: string }) =>
  adminFetch('/admin/categories/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export interface SecurityEventRow {
  id: number;
  event_id: string;
  severity: 'low' | 'medium' | 'high';
  event_type: string;
  endpoint: string;
  source_ip_hash: string;
  user_identifier: string;
  description: string;
  action_taken: string;
  alert_sent: boolean;
  alert_status: string;
  status: 'unresolved' | 'reviewed' | 'resolved';
  owner_notes: string;
  created_at: string;
}

export interface SecurityMonitorResponse {
  counts: {
    total: number;
    low: number;
    medium: number;
    high: number;
    unresolved: number;
    alerts_sent: number;
  };
  results: SecurityEventRow[];
}

export const fetchSecurityEvents = (q = '', severity = '') => {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (severity) params.set('severity', severity);
  const qs = params.toString();
  return adminFetch<SecurityMonitorResponse>(`/admin/security/${qs ? `?${qs}` : ''}`);
};

export const updateSecurityEvent = (
  id: number,
  payload: { status?: string; owner_notes?: string }
) =>
  adminFetch(`/admin/security/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
