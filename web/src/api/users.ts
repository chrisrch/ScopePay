import { request } from "./client";
import { authHeaders } from "./auth";
import { searchUsers as searchUsersPaginated, type Paginated, type SearchQuery, type UserResult } from "./search";

/** Backend shape from GET /users and GET /users/:id (dto.UserResponse). */
export type UserSummary = UserResult;

/** GET /users?id=&name=&page=&limit=; paginated, case-insensitive substring match on name. */
export function searchUsers(params: SearchQuery): Promise<Paginated<UserSummary>> {
  return searchUsersPaginated(params);
}

/** GET /users/:id; returns a user by id. */
export function getUser(id: number): Promise<UserSummary> {
  return request<UserSummary>(`/users/${id}`, {
    method: "GET",
    headers: authHeaders(),
  });
}

export type ProfileStats = {
  completedProjects: number;
  reviewCount: number;
  avgRating: number;
};

export type PortfolioProject = {
  id: number;
  title: string;
  scopeSummary: string;
  completedAt: string;
  milestoneCount: number;
  totalAmountCents: number;
  currency: string;
  clientName?: string;
  freelancerName?: string;
};

export type UserReview = {
  id: number;
  projectId: number;
  projectTitle: string;
  reviewerId: number;
  reviewerName: string;
  reviewerRole: "client" | "freelancer";
  rating: number;
  comment: string;
  createdAt: string;
};

export type UserProfile = {
  id: number;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  stats: ProfileStats;
  completedProjects: PortfolioProject[];
  reviews: UserReview[];
};

/** GET /users/:id/profile; public profile with completed work and reviews. */
export function getUserProfile(id: number): Promise<UserProfile> {
  return request<UserProfile>(`/users/${id}/profile`, {
    method: "GET",
    headers: authHeaders(),
  });
}
