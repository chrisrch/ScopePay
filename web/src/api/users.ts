import { request } from "./client";
import { authHeaders } from "./auth";

/**
 * Backend shape from GET/POST /users (dto.UserResponse).
 * `freelancerName` is the JSON key even though it holds any user's name.
 * `id` is optional so the card can link to /users/:id once the API exposes it.
 */
export type UserSummary = {
  id?: number;
  freelancerName: string;
  role: string;
};

/** POST /users with `{ name }`; returns users with the caller's role whose name matches. */
export function searchUsers(name: string): Promise<UserSummary[]> {
  return request<UserSummary[]>("/users", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ name }),
  });
}

/** GET /users/:id; returns same-role user by id. */
export function getUser(id: number): Promise<UserSummary> {
  return request<UserSummary>(`/users/${id}`, {
    method: "GET",
    headers: authHeaders(),
  });
}
