export type PostState =
  | 'verified'
  | 'draft'
  | 'pending'
  | 'mismatch'
  | 'tampered'
  | 'private'
  | 'none';

export interface PostSummary {
  id: string;
  title: string;
  slug: string;
  status: string;
  visibility: string;
  url: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
  revisions: number;
  words: number | null;
  lastSaved: string | null;
  state: PostState;
  detail: string;
  chainOk: boolean | null;
  contentMatch: boolean | null;
  verifyUrl: string | null;
}

export interface OverviewSummary {
  totalPosts: number;
  trackedPosts: number;
  verifiedPosts: number;
  attentionPosts: number;
  totalRevisions: number;
  drafts: number;
  publicPosts: number;
  missingHistory: number;
}

export interface Overview {
  generatedAt: string;
  summary: OverviewSummary;
  posts: PostSummary[];
}

export interface DetailEntry {
  n: number;
  saved: string;
  words: number;
  digest: string;
  hash: string;
  verified: boolean;
}

export interface PostDetail {
  post: PostSummary;
  chainOk: boolean;
  contentMatch: boolean | null;
  entries: DetailEntry[];
  verifyUrl: string | null;
  logUrl: string | null;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, token: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'Could not reach the dashboard API.');
  }
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (typeof body?.error === 'string') message = body.error;
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiError(response.status, message);
  }
  return (await response.json()) as T;
}

export function fetchOverview(token: string) {
  return request<Overview>('/admin/api/posts', token);
}

export function fetchPostDetail(id: string, token: string) {
  return request<PostDetail>(`/admin/api/posts/${id}`, token);
}
