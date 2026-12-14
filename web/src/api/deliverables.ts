import { authHeaders, getToken } from "./auth";
import { request } from "./client";

export type DeliverableStatus = "in_review" | "approved" | "changes_requested";
export type DeliverableViewerRole = "client" | "freelancer";

export type Deliverable = {
  id: number;
  projectId: number;
  milestoneId: number;
  title: string;
  notes: string;
  linkUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  status: DeliverableStatus;
  reviewNote: string;
  reviewedAt?: string;
  createdAt: string;
};

export type DeliverableList = {
  viewerRole: DeliverableViewerRole;
  deliverables: Deliverable[];
};

export function listDeliverables(projectId: number): Promise<DeliverableList> {
  return request<DeliverableList>(`/projects/${projectId}/deliverables`, { headers: authHeaders() });
}

/** Multipart submit: any of file / linkUrl must be present, plus a milestone. */
export function submitDeliverable(
  projectId: number,
  form: { milestoneId: number; title: string; notes?: string; linkUrl?: string; file?: File | null },
): Promise<Deliverable> {
  const body = new FormData();
  body.set("milestoneId", String(form.milestoneId));
  body.set("title", form.title);
  body.set("notes", form.notes ?? "");
  body.set("linkUrl", form.linkUrl ?? "");
  if (form.file) body.set("file", form.file);

  // No Content-Type header: the browser sets the multipart boundary itself.
  const token = authHeaders() as Record<string, string>;
  delete token["Content-Type"];

  return request<Deliverable>(`/projects/${projectId}/deliverables`, {
    method: "POST",
    headers: token,
    body,
  });
}

export function approveDeliverable(projectId: number, deliverableId: number, note = ""): Promise<Deliverable> {
  return request<Deliverable>(`/projects/${projectId}/deliverables/${deliverableId}/approve`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ note }),
  });
}

export function requestDeliverableChanges(projectId: number, deliverableId: number, note: string): Promise<Deliverable> {
  return request<Deliverable>(`/projects/${projectId}/deliverables/${deliverableId}/request-changes`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ note }),
  });
}

/** Absolute URL for downloading a stored file; needs the bearer token, so fetch it, don't link it. */
export function deliverableFileUrl(projectId: number, deliverableId: number): string {
  return `/api/projects/${projectId}/deliverables/${deliverableId}/file`;
}

/** Fetches the file with the bearer token, then hands it to the browser as a download. */
export async function downloadDeliverableFile(
  projectId: number,
  deliverableId: number,
  fileName: string,
): Promise<void> {
  const res = await fetch(deliverableFileUrl(projectId, deliverableId), {
    headers: { Authorization: `Bearer ${getToken() ?? ""}` },
  });
  if (!res.ok) {
    throw new Error(`download failed (HTTP ${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName || "download";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}