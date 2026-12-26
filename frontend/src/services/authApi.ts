import type { AuthUser, UserActivityResponse } from '@/types/auth';
import { getFirebaseIdToken } from '@/services/firebase';

const API_BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '');
let cachedCsrfToken = '';

export function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

export async function ensureCsrfCookie(): Promise<string> {
  let token = getCookie('csrftoken') || cachedCsrfToken;
  if (!token) {
    try {
      const res = await fetch(`${API_BASE}/auth/csrf/`, { credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (data && typeof data.csrfToken === 'string' && data.csrfToken) {
        cachedCsrfToken = data.csrfToken;
      }
    } catch {
      // Ignore network errors here; subsequent request will surface any connectivity issue
    }
    token = getCookie('csrftoken') || cachedCsrfToken || '';
  }
  return token;
}

export async function getFirebaseAuthHeader(): Promise<Record<string, string>> {
  const token = await getFirebaseIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function authFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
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
    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.detail || 'Request failed') as Error & {
      errors?: Record<string, string>;
      status?: number;
      data?: Record<string, unknown>;
    };
    err.errors = data.errors;
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

export function fetchCurrentUser(): Promise<{ user: AuthUser }> {
  return authFetch<{ user: AuthUser }>('/auth/me/');
}

export function signUp(payload: {
  full_name: string;
  username: string;
  email: string;
  password: string;
  confirm_password: string;
  accept_terms: boolean;
}): Promise<{
  user: AuthUser;
  email_configured: boolean;
  verification_email_sent: boolean;
  message: string;
}> {
  return authFetch('/auth/signup/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function signIn(payload: {
  identifier: string;
  password: string;
  remember_me: boolean;
}): Promise<{ user: AuthUser }> {
  return authFetch('/auth/signin/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function signOut(): Promise<{ detail: string }> {
  return authFetch('/auth/signout/', { method: 'POST' });
}

export function signInWithFirebaseToken(
  idToken: string,
  mode: 'signin' | 'signup' = 'signin'
): Promise<{ user: AuthUser }> {
  return authFetch('/auth/firebase/', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ id_token: idToken, mode }),
  });
}

export function updateProfile(formData: FormData): Promise<{ user: AuthUser }> {
  return authFetch('/auth/me/', {
    method: 'PATCH',
    body: formData,
  });
}

export function fetchMyActivity(): Promise<UserActivityResponse> {
  return authFetch('/auth/me/activity/');
}

export function requestPasswordReset(
  email: string
): Promise<{ email_configured: boolean; detail: string }> {
  return authFetch('/auth/forgot-password/', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function confirmPasswordReset(payload: {
  token: string;
  password: string;
  confirm_password: string;
}): Promise<{ detail: string }> {
  return authFetch('/auth/reset-password/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function verifyEmailToken(
  token: string
): Promise<{ status: string; detail: string }> {
  return authFetch('/auth/verify-email/', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export function resendVerificationEmail(): Promise<{
  email_configured: boolean;
  detail: string;
}> {
  return authFetch('/auth/resend-verification/', { method: 'POST' });
}

export function checkWebsiteDuplicate(url: string): Promise<{
  valid: boolean;
  duplicate: boolean;
  domain?: string;
  detail: string;
}> {
  return authFetch(`/websites/check-duplicate/?url=${encodeURIComponent(url)}`);
}

export function submitWebsite(formData: FormData): Promise<{
  id: number;
  name: string;
  slug: string;
  domain: string;
  status: string;
  message: string;
}> {
  return authFetch('/websites/submit/', {
    method: 'POST',
    body: formData,
  });
}

export function fetchWebsiteDetail(
  slug: string,
  reviewSort: 'newest' | 'oldest' | 'highest_rated' = 'newest'
) {
  return authFetch<import('@/types/website').WebsiteDetailData>(
    `/websites/${slug}/?review_sort=${reviewSort}`
  );
}

export function updateAccountPreferences(preferences: {
  email_notifications: boolean;
  public_profile: boolean;
}) {
  return authFetch<{ user: AuthUser }>('/auth/me/', {
    method: 'PATCH',
    body: JSON.stringify({ preferences }),
  });
}

export function deleteOwnAccount() {
  return authFetch<{ detail: string }>('/auth/me/', { method: 'DELETE' });
}

export function markNotificationsRead() {
  return authFetch<{ detail: string }>('/auth/notifications/read/', { method: 'POST' });
}

export function createReview(
  slug: string,
  payload: { rating: number; title: string; body: string }
) {
  return authFetch<import('@/types/website').WebsiteReview>(
    `/websites/${slug}/reviews/`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export function updateReview(
  reviewId: number,
  payload: { rating: number; title: string; body: string }
) {
  return authFetch<import('@/types/website').WebsiteReview>(`/reviews/${reviewId}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteReview(reviewId: number) {
  return authFetch<{ detail: string }>(`/reviews/${reviewId}/`, {
    method: 'DELETE',
  });
}

export function toggleBookmark(slug: string) {
  return authFetch<{ bookmarked: boolean; saved_count: number }>(
    `/websites/${slug}/bookmark/`,
    { method: 'POST' }
  );
}

export function submitReport(payload: {
  website_id: number;
  review_id?: number;
  reason: string;
  details: string;
}) {
  return authFetch<{ detail: string }>('/reports/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitContactForm(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}) {
  return authFetch<{ detail: string }>('/contact/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchRedirectInfo(websiteId: number | string) {
  return authFetch<{
    id: number;
    name: string;
    slug: string;
    url: string;
    domain: string;
    category_name: string;
    subcategory: string;
    short_description: string;
    detailed_description: string;
    country: string;
    features: string[];
    is_verified: boolean;
    resolved_logo: string | null;
    resolved_thumbnail: string | null;
  }>(`/go/${websiteId}/`);
}

export function proceedToExternalWebsite(websiteId: number | string) {
  return authFetch<{ redirect_url: string }>(`/go/${websiteId}/proceed/`, {
    method: 'POST',
  });
}
