import { authHeaders } from "./auth";
import { request } from "./client";
import type { Milestone, ProjectReview, ProjectStatus } from "./projects";
import type { Deliverable } from "./deliverables";


export type ShareViewerRole = "client" | "freelancer";

export type ShareProject = {
  id: number;
  title: string;
  freelancerName: string;
  scopeSummary: string;
  status: ProjectStatus;
  editRequestNote: string;
  viewerRole: ShareViewerRole;
  milestones: Milestone[];
  deliverables: Deliverable[];
  reviews?: ProjectReview[];
};

export function getShare(token: string): Promise<ShareProject> {
  return request<ShareProject>(`/share/${token}`, { headers: authHeaders() });
}

export function approveShare(token: string): Promise<ShareProject> {
  return request<ShareProject>(`/share/${token}/approve`, { method: "POST", headers: authHeaders() });
}

export function requestChanges(token: string, note: string): Promise<ShareProject> {
  return request<ShareProject>(`/share/${token}/request-changes`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ note }),
  });
}
