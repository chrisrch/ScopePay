import type { ProjectStatus } from "../api/projects";

export const statusLabel: Record<ProjectStatus, string> = {
  draft: "Draft",
  sent: "Awaiting approval",
  approved: "Approved",
  in_progress: "In progress",
  complete: "Complete",
  revision_requested: "Changes requested",
};

/** Pill modifier: known statuses map to a tone, anything unknown falls back to draft. */
export function statusTone(status: string): ProjectStatus {
  return status in statusLabel ? (status as ProjectStatus) : "draft";
}

export function statusText(status: string): string {
  return statusLabel[statusTone(status)];
}

/* ---------- milestone statuses ---------- */

export type MilestoneStatus = "pending" | "in_review" | "in_progress" | "awaiting_payment" | "paid" | "delivered";

export const milestoneLabel: Record<MilestoneStatus, string> = {
  pending: "Not started",
  in_review: "In review",
  in_progress: "In progress",
  awaiting_payment: "Awaiting payment",
  paid: "Paid",
  delivered: "Approved",
};

export function milestoneTone(status: string): MilestoneStatus {
  return status in milestoneLabel ? (status as MilestoneStatus) : "pending";
}

export function milestoneText(status: string): string {
  return milestoneLabel[milestoneTone(status)];
}

/* ---------- deliverable statuses ---------- */

export type DeliverableStatus = "in_review" | "approved" | "changes_requested";

export const deliverableLabel: Record<DeliverableStatus, string> = {
  in_review: "In review",
  approved: "Approved",
  changes_requested: "Changes requested",
};

export function deliverableTone(status: string): DeliverableStatus {
  return status in deliverableLabel ? (status as DeliverableStatus) : "in_review";
}

export function deliverableText(status: string): string {
  return deliverableLabel[deliverableTone(status)];
}
