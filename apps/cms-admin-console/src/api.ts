import type {
  MetricsSummary,
  Post,
  PostPayload,
  Section,
  SectionPayload,
  TokenResponse,
  User,
} from "./types";

export const ENV_URLS = {
  cmsApi: (import.meta.env.VITE_CMS_API_URL || "http://localhost:8000").replace(/\/+$/, ""),
  metricsApi: (import.meta.env.VITE_METRICS_API_URL || "http://localhost:8002").replace(/\/+$/, ""),
  ssgBuilder: (import.meta.env.VITE_SSG_BUILDER_URL || "http://localhost:8001").replace(/\/+$/, ""),
  cmsLanding: import.meta.env.VITE_CMS_LANDING_URL || "#",
  devBlog: import.meta.env.VITE_DEV_BLOG_URL || "#",
  productLanding: import.meta.env.VITE_PRODUCT_LANDING_URL || "#",
};

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

export function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function apiFetch<T>(
  baseUrl: string,
  path: string,
  options: RequestInit & { token?: string | null; idempotencyKey?: string } = {},
): Promise<{ data: T; status: number; replay: boolean }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let detail = `Error HTTP ${response.status}`;
    try {
      const json = await response.json();
      if (typeof json?.detail === "string") {
        detail = json.detail;
      } else if (json?.detail) {
        detail = JSON.stringify(json.detail);
      }
    } catch {
      const text = await response.text().catch(() => "");
      if (text) detail = text;
    }
    throw new ApiError(response.status, detail);
  }

  const replay = response.headers.get("X-Idempotent-Replay") === "true";
  if (response.status === 204) {
    return { data: undefined as T, status: 204, replay };
  }

  const data = (await response.json()) as T;
  return { data, status: response.status, replay };
}

export const cmsApi = {
  login: (email: string, password: string) =>
    apiFetch<TokenResponse>(ENV_URLS.cmsApi, "/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  me: (token: string) =>
    apiFetch<User>(ENV_URLS.cmsApi, "/api/v1/auth/me", { token }),

  listPosts: (token: string, statusFilter?: string) => {
    const query = statusFilter && statusFilter !== "ALL" ? `?status_filter=${statusFilter}` : "";
    return apiFetch<Post[]>(ENV_URLS.cmsApi, `/api/v1/posts${query}`, { token });
  },

  createPost: (token: string, payload: PostPayload, idempotencyKey = newIdempotencyKey()) =>
    apiFetch<Post>(ENV_URLS.cmsApi, "/api/v1/posts", {
      method: "POST",
      token,
      idempotencyKey,
      body: JSON.stringify(payload),
    }),

  updatePost: (
    token: string,
    postId: number,
    payload: Partial<PostPayload>,
    idempotencyKey = newIdempotencyKey(),
  ) =>
    apiFetch<Post>(ENV_URLS.cmsApi, `/api/v1/posts/${postId}`, {
      method: "PATCH",
      token,
      idempotencyKey,
      body: JSON.stringify(payload),
    }),

  deletePost: (token: string, postId: number) =>
    apiFetch<void>(ENV_URLS.cmsApi, `/api/v1/posts/${postId}`, {
      method: "DELETE",
      token,
    }),

  listSections: (token: string) =>
    apiFetch<Section[]>(ENV_URLS.cmsApi, "/api/v1/sections", { token }),

  createSection: (token: string, payload: SectionPayload, idempotencyKey = newIdempotencyKey()) =>
    apiFetch<Section>(ENV_URLS.cmsApi, "/api/v1/sections", {
      method: "POST",
      token,
      idempotencyKey,
      body: JSON.stringify(payload),
    }),

  updateSection: (
    token: string,
    sectionId: number,
    payload: Partial<SectionPayload>,
    idempotencyKey = newIdempotencyKey(),
  ) =>
    apiFetch<Section>(ENV_URLS.cmsApi, `/api/v1/sections/${sectionId}`, {
      method: "PATCH",
      token,
      idempotencyKey,
      body: JSON.stringify(payload),
    }),

  deleteSection: (token: string, sectionId: number) =>
    apiFetch<void>(ENV_URLS.cmsApi, `/api/v1/sections/${sectionId}`, {
      method: "DELETE",
      token,
    }),

  triggerSsgBuild: (token: string) =>
    apiFetch<Record<string, unknown>>(ENV_URLS.cmsApi, "/api/v1/ssg/trigger", {
      method: "POST",
      token,
    }),
};

export const metricsApi = {
  getSummary: async (): Promise<MetricsSummary | null> => {
    try {
      const { data } = await apiFetch<MetricsSummary>(
        ENV_URLS.metricsApi,
        "/api/v1/metrics/summary",
      );
      return data;
    } catch {
      return null;
    }
  },
};
