import type { WebsiteCardData } from './website';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  is_active: boolean;
  is_staff: boolean;
  is_owner: boolean;
  is_primary_owner?: boolean;
  is_secondary_owner?: boolean;
  owner_level?: 'PRIMARY_OWNER' | 'SECONDARY_OWNER' | null;
  owner_permissions?: Record<string, boolean>;
  role: 'user' | 'primary_owner' | 'secondary_owner';
  date_joined: string;
  profile: {
    full_name: string;
    bio: string;
    avatar_url: string | null;
    email_verified: boolean;
    auth_provider: string;
    preferences: {
      email_notifications?: boolean;
      public_profile?: boolean;
    };
    profile_completion: number;
    created_at: string;
  };
  stats: {
    total_submissions: number;
    approved_websites: number;
    pending_submissions: number;
    rejected_submissions: number;
    total_reviews: number;
    saved_websites: number;
  };
}

export interface UserSubmissionItem extends WebsiteCardData {
  url: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  admin_feedback?: string;
}

export interface UserReviewItem {
  id: number;
  website_id: number;
  website_name: string;
  website_slug: string;
  rating: number;
  title: string;
  body: string;
  created_at: string;
}

export interface UserNotificationItem {
  id: number;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface UserActivityResponse {
  submissions: UserSubmissionItem[];
  reviews: UserReviewItem[];
  saved_websites: WebsiteCardData[];
  recently_viewed: WebsiteCardData[];
  notifications: UserNotificationItem[];
}
