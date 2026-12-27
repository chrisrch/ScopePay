import { request } from "./client";
import { authHeaders } from "./auth";

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type Paginated<T> = {
  data: T[];
  pagination: Pagination;
};

export type UserResult = {
  id: number;
  email: string;
  name: string;
  role: string;
};

export type ProjectResult = {
  id: number;
  clientId: number;
  freelancerName: string;
  freelancerEmail: string;
  title: string;
  rawRequest: string;
  scopeSummary: string;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type SearchAllResult = {
  users: Paginated<UserResult>;
  projects: Paginated<ProjectResult>;
};

export type SearchQuery = {
  id?: string;
  name?: string;
  page?: number;
  limit?: number;
};

function queryString(params: SearchQuery): string {
  const q = new URLSearchParams();
  if (params.id) q.set("id", params.id);
  if (params.name) q.set("name", params.name);
  if (params.page && params.page > 1) q.set("page", String(params.page));
  if (params.limit) q.set("limit", String(params.limit));
  return q.toString();
}

/** GET /users?id=&name=&page=&limit=; case-insensitive substring match on name. */
export function searchUsers(params: SearchQuery): Promise<Paginated<UserResult>> {
  return request<Paginated<UserResult>>(`/users?${queryString(params)}`, {
    method: "GET",
    headers: authHeaders(),
  });
}

/** GET /search/projects?id=&name=&page=&limit=; matches title or raw request. */
export function searchProjects(params: SearchQuery): Promise<Paginated<ProjectResult>> {
  return request<Paginated<ProjectResult>>(`/search/projects?${queryString(params)}`, {
    method: "GET",
    headers: authHeaders(),
  });
}

/** GET /search/all?id=&name=&page=&limit=; returns users and projects for the same query. */
export function searchAll(params: SearchQuery): Promise<SearchAllResult> {
  return request<SearchAllResult>(`/search/all?${queryString(params)}`, {
    method: "GET",
    headers: authHeaders(),
  });
}
