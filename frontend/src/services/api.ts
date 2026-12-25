import type {
  Category,
  ExploreQueryParams,
  ExploreResponse,
  HomepageSectionsResponse,
} from '@/types/website';

const API_BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '');

async function requestJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    signal,
    headers: {
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function fetchCategories(signal?: AbortSignal): Promise<Category[]> {
  return requestJson<Category[]>(`${API_BASE}/categories/`, signal);
}

export function fetchHomepageSections(
  signal?: AbortSignal
): Promise<HomepageSectionsResponse> {
  return requestJson<HomepageSectionsResponse>(`${API_BASE}/websites/home/`, signal);
}

export function fetchExploreWebsites(
  params: ExploreQueryParams,
  signal?: AbortSignal
): Promise<ExploreResponse> {
  const search = new URLSearchParams();

  if (params.q) search.set('q', params.q);
  if (params.category && params.category.length > 0) {
    search.set('category', params.category.join(','));
  }
  if (params.audience) search.set('audience', params.audience);
  if (params.rating) search.set('rating', params.rating);
  if (params.country) search.set('country', params.country);
  if (params.sort) search.set('sort', params.sort);
  if (params.verified) search.set('verified', 'true');
  if (params.recent) search.set('recent', 'true');
  if (params.most_reviewed) search.set('most_reviewed', 'true');
  if (params.free_service) search.set('free_service', 'true');
  if (params.online_shopping) search.set('online_shopping', 'true');
  if (params.international) search.set('international', 'true');
  if (params.regional) search.set('regional', 'true');
  if (params.page && params.page > 1) search.set('page', String(params.page));

  const qs = search.toString();
  return requestJson<ExploreResponse>(
    `${API_BASE}/websites/${qs ? `?${qs}` : ''}`,
    signal
  );
}
