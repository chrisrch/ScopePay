import { useState } from "react";
import type { ApiError } from "../api/client";
import {
  approveDeliverable,
  downloadDeliverableFile,
  listDeliverables,
  requestDeliverableChanges,
  submitDeliverable,
  type Deliverable,
} from "../api/deliverables";
import type { Milestone } from "../api/projects";
import { formatMoney } from "../lib/money";
import { deliverableText, deliverableTone } from "../lib/status";
import { DownloadIcon, ExternalLinkIcon } from "./Icons";

export type DeliverablesPanelProps = {
  projectId: number;
  viewerRole: "client" | "freelancer";
  milestones: Milestone[];
  deliverables: Deliverable[];
  /** Called after a mutation so the parent can refresh its own copy. */
  onChanged: () => void | Promise<void>;
  /** Extra class for the wrapping section, so each page can size it. */
  className?: string;
  /** Whether the freelancer may submit new work right now. */
  allowSubmit?: boolean;
};

const EMPTY_FORM = { milestoneId: "", title: "", notes: "", linkUrl: "" };

export default function DeliverablesPanel({
  projectId,
  viewerRole,
  milestones,
  deliverables,
  onChanged,
  className,
  allowSubmit = true,
}: DeliverablesPanelProps) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [file, setFile] = useState<File | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reviewFor, setReviewFor] = useState<number | null>(null);
  const [reviewNote, setReviewNote] = useState("");

  const isClient = viewerRole === "client";
  const canSubmit = allowSubmit && milestones.some((m) => m.status !== "delivered");

  function patch(next: Partial<typeof form>) {
    setForm((f) => ({ ...f, ...next }));
  }

  async function handleSubmit() {
    setError(null);
    if (!form.milestoneId) {
      setError("Choose which milestone this work belongs to.");
      return;
    }
    if (!file && !form.linkUrl.trim()) {
      setError("Attach a file or paste a link.");
      return;
    }
    setBusy(true);
    try {
      await submitDeliverable(projectId, {
        milestoneId: Number(form.milestoneId),
        title: form.title,
        notes: form.notes,
        linkUrl: form.linkUrl,
        file,
      });
      setForm(EMPTY_FORM);
      setFile(null);
      setShowForm(false);
      await onChanged();
    } catch (e) {
      const apiErr = (e as ApiError).error;
      setError(Object.values(apiErr?.fields ?? {})[0] ?? apiErr?.message ?? "failed to submit");
    } finally {
      setBusy(false);
    }
  }

  async function handleApprove(d: Deliverable) {
    setError(null);
    setBusy(true);
    try {
      await approveDeliverable(projectId, d.id);
      setReviewFor(null);
      setReviewNote("");
      await onChanged();
    } catch (e) {
      setError((e as ApiError).error?.message ?? "failed to approve");
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestChanges(d: Deliverable) {
    setError(null);
    if (!reviewNote.trim()) {
      setError("Explain what needs to change.");
      return;
    }
    setBusy(true);
    try {
      await requestDeliverableChanges(projectId, d.id, reviewNote);
      setReviewFor(null);
      setReviewNote("");
      await onChanged();
    } catch (e) {
      setError((e as ApiError).error?.message ?? "failed to send feedback");
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload(d: Deliverable) {
    setError(null);
    try {
      await downloadDeliverableFile(projectId, d.id, d.fileName);
    } catch {
      setError("download failed");
    }
  }

  // Stable order so milestone headings match the page's numbering.
  const ordered = [...deliverables].sort((a, b) => b.milestoneId - a.milestoneId || a.id - b.id);
  const byMilestone = new Map<number, Deliverable[]>();
  for (const d of ordered) {
    const list = byMilestone.get(d.milestoneId) ?? [];
    list.push(d);
    byMilestone.set(d.milestoneId, list);
  }

  return (
    <section className={`block deliverables-block ${className ?? ""}`}>
      <div className="block-head">
        <div>
          <h2>Deliverables</h2>
          <p className="block-sub">
            {isClient
              ? "Review submitted work and approve it to close out each milestone."
              : "Attach the work for a milestone, then submit it for client review."}
          </p>
        </div>
        <span className="block-meta">
          {deliverables.length} {deliverables.length === 1 ? "item" : "items"}
        </span>
      </div>

      {error && <p className="alert">{error}</p>}

      {deliverables.length === 0 ? (
        <p className="empty">
          {isClient
            ? "Nothing submitted yet. The freelancer will post work here for review."
            : "No deliverables yet. Submit your first file or demo link below."}
        </p>
      ) : (
        <div className="deliverable-groups">
          {milestones
            .filter((m) => byMilestone.has(m.id))
            .map((m, i) => (
              <div className="deliverable-group" key={m.id}>
                <div className="deliverable-group-head">
                  <span className="milestone-index">{i + 1}</span>
                  <div>
                    <h3>{m.title}</h3>
                    <span className="block-meta">{formatMoney(m.amountCents, m.currency)}</span>
                  </div>
                  <span className={`pill pill-${m.status}`}>{milestonePillText(m.status)}</span>
                </div>

                <ul className="deliverable-list">
                  {(byMilestone.get(m.id) ?? []).map((d) => (
                    <li className={`deliverable-card is-${deliverableTone(d.status)}`} key={d.id}>
                      <div className="deliverable-card-top">
                        <div className="deliverable-title">
                          <h4>{d.title || d.fileName || "Untitled submission"}</h4>
                          <span className="block-meta">
                            Submitted {new Date(d.createdAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                        </div>
                        <span className={`pill pill-${d.status}`}>{deliverableText(d.status)}</span>
                      </div>

                      {d.notes && <p className="deliverable-notes">{d.notes}</p>}

                      <div className="deliverable-assets">
                        {d.fileName && (
                          <button className="asset-chip" onClick={() => handleDownload(d)} type="button">
                            <span className="asset-icon" aria-hidden="true"><DownloadIcon size={13} /></span>
                            <span className="asset-name">{d.fileName}</span>
                            <span className="asset-meta">{formatBytes(d.fileSize)}</span>
                          </button>
                        )}
                        {d.linkUrl && (
                          <a className="asset-chip" href={d.linkUrl} target="_blank" rel="noreferrer">
                            <span className="asset-icon" aria-hidden="true"><ExternalLinkIcon size={13} /></span>
                            <span className="asset-name">{shortLink(d.linkUrl)}</span>
                            <span className="asset-meta">Demo link</span>
                          </a>
                        )}
                      </div>

                      {d.reviewNote && (
                        <p className="deliverable-review">
                          <strong>Client feedback:</strong> {d.reviewNote}
                        </p>
                      )}

                      {isClient && d.status === "in_review" && (
                        <div className="deliverable-actions">
                          {reviewFor === d.id ? (
                            <div className="deliverable-review-form">
                              <label className="field">
                                What needs to change?
                                <textarea
                                  rows={3}
                                  value={reviewNote}
                                  onChange={(e) => setReviewNote(e.target.value)}
                                  placeholder="e.g. the hero copy is off-brand, and mobile spacing is tight"
                                  maxLength={2000}
                                />
                              </label>
                              <div className="form-actions">
                                <button className="btn btn-ghost btn-sm" onClick={() => { setReviewFor(null); setReviewNote(""); }}>
                                  Cancel
                                </button>
                                <button className="btn btn-sm btn-danger" onClick={() => handleRequestChanges(d)} disabled={busy}>
                                  Send back for changes
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <button className="btn btn-sm" onClick={() => setReviewFor(d.id)}>
                                Request changes
                              </button>
                              <button className="btn btn-primary btn-sm" onClick={() => handleApprove(d)} disabled={busy}>
                                Approve work
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </div>
      )}

      {!isClient && (
        <div className="deliverable-submit">
          {!canSubmit && (
            <p className="block-meta">
              {milestones.some((m) => m.status == "delivered")
                ? "Every milestone has been approved — nothing left to submit."
                : "You can submit work once the client approves the proposal."}
            </p>
          )}

          {canSubmit && !showForm && (
            <button className="btn btn-primary btn-sm" onClick={() => setShowForm(true)} type="button">
              Submit deliverable
            </button>
          )}

          {canSubmit && showForm && (
            <div className="form-stack">
              <div className="field-grid">
                <label className="field">
                  Milestone
                  <select
                    value={form.milestoneId}
                    onChange={(e) => patch({ milestoneId: e.target.value })}
                    required
                  >
                    <option value="">Choose a milestone…</option>
                    {milestones.map((m, i) => (
                      <option
                        key={m.id}
                        value={m.id}
                        disabled={m.status === "delivered" || m.status === "in_review"}
                      >
                        {i + 1}. {m.title}
                        {m.status === "delivered"
                          ? " (approved)"
                          : m.status === "in_review"
                            ? " (in review)"
                            : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Title
                  <input
                    value={form.title}
                    onChange={(e) => patch({ title: e.target.value })}
                    placeholder="Homepage demo v1"
                    maxLength={200}
                    required
                  />
                </label>
              </div>

              <label className="field">
                Notes for the client
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => patch({ notes: e.target.value })}
                  placeholder="What changed, what to look at, anything to test."
                  maxLength={4000}
                />
              </label>

              <div className="field-grid">
                <label className="field">
                  Demo link (optional)
                  <input
                    value={form.linkUrl}
                    onChange={(e) => patch({ linkUrl: e.target.value })}
                    placeholder="https://figma.com/…"
                    type="url"
                    maxLength={2000}
                  />
                </label>
                <label className="field">
                  File (optional)
                  <input
                    type="file"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>

              <p className="field-hint">Attach a file, a demo link, or both. One of them is required.</p>

              <div className="form-actions">
                <button className="btn btn-ghost" onClick={() => setShowForm(false)} disabled={busy}>
                  Cancel
                </button>
                <button className="btn btn-primary" onClick={handleSubmit} disabled={busy}>
                  {busy ? "Submitting…" : "Submit for review"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/* ---------- small local helpers ---------- */

function milestonePillText(status: string) {
  switch (status) {
    case "in_review": return "In review";
    case "awaiting_payment": return "Awaiting payment";
    case "paid": return "Paid";
    case "delivered": return "Approved";
    case "in_progress": return "In progress";
    default: return "Not started";
  }
}

function formatBytes(bytes: number) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function shortLink(url: string) {
  try {
    const u = new URL(url);
    const tail = u.pathname.length > 1 ? u.pathname : "";
    return `${u.host}${tail}`.slice(0, 48);
  } catch {
    return url.slice(0, 48);
  }
}

/** Re-exported so pages can refresh the list after a milestone edit. */
export { listDeliverables };
