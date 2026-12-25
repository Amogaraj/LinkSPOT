export interface WebsiteReview {
  id: number;
  author_username: string;
  author_name: string;
  rating: number;
  title: string;
  body: string;
  is_owner: boolean;
  created_at: string;
  updated_at: string;
}

export interface WebsiteDetailData extends WebsiteCardData {
  url: string;
  detailed_description: string;
  target_audience: string;
  features: string[];
  additional_info: string;
  status: string;
  is_bookmarked: boolean;
  rating_distribution?: Record<string, number>;
  reviews: WebsiteReview[];
  similar_websites: WebsiteCardData[];
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  icon_name: string;
  display_order: number;
  website_count: number;
}

export interface WebsiteCardData {
  id: number;
  name: string;
  slug: string;
  domain: string;
  category_name: string;
  category_slug: string;
  subcategory?: string;
  short_description: string;
  resolved_logo: string | null;
  resolved_thumbnail: string | null;
  country: string;
  is_verified: boolean;
  is_featured: boolean;
  is_demo: boolean;
  is_free_service: boolean;
  is_online_shopping: boolean;
  is_international: boolean;
  outbound_clicks_count: number;
  average_rating: number | null;
  review_count: number;
  created_at: string;
  approved_at: string | null;
}

export interface HomepageSectionsResponse {
  has_demo_data: boolean;
  recently_added: WebsiteCardData[];
}

export interface ExploreResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: WebsiteCardData[];
  available_countries: string[];
}

export type SortOption =
  | 'recently_added'
  | 'oldest'
  | 'highest_rated'
  | 'lowest_rated'
  | 'most_reviewed'
  | 'alpha_asc'
  | 'alpha_desc'
  | 'most_visited';

export interface ExploreQueryParams {
  q?: string;
  category?: string[];
  audience?: 'men' | 'women' | 'children' | '';
  rating?: string;
  country?: string;
  sort?: SortOption;
  verified?: boolean;
  recent?: boolean;
  most_reviewed?: boolean;
  free_service?: boolean;
  online_shopping?: boolean;
  international?: boolean;
  regional?: boolean;
  page?: number;
}
