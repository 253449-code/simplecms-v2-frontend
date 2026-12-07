export type UserRole = "admin" | "editor" | "lector";

export type PostStatus = "BORRADOR" | "PUBLICADO" | "ARCHIVADO";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Post {
  id: number;
  title: string;
  slug: string;
  summary: string | null;
  content: string;
  author: string;
  category: string | null;
  tags: string | null;
  status: PostStatus;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PostPayload {
  title: string;
  slug: string;
  summary?: string;
  content: string;
  author: string;
  category?: string;
  tags?: string;
  status: PostStatus;
}

export interface Section {
  id: number;
  key_name: string;
  title: string;
  subtitle: string | null;
  content: string | null;
  metadata_json: string | null;
  order: number;
  is_active: boolean;
}

export interface SectionPayload {
  key_name?: string;
  title: string;
  subtitle?: string | null;
  content?: string | null;
  order: number;
  is_active: boolean;
}

export interface MetricsSummary {
  total_visits: number;
  total_events: number;
  visits_by_site: Record<string, number>;
  top_posts: Array<{ slug: string; views: number }>;
  cta_clicks: Array<{ site: string; cta_name: string; clicks: number }>;
  recent_activity: Array<{
    id: number;
    site: string;
    event_type: string;
    path: string;
    post_slug: string | null;
    cta_name: string | null;
    created_at: string;
  }>;
}
