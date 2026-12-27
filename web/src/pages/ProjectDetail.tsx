import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import type { ApiError } from "../api/client";
import {
  getProject,
  sendProject,
  updateProject,
  createMilestone,
  deleteMilestone,
  type Project,
  unlockProject,
} from "../api/projects";
import { listDeliverables, type Deliverable } from "../api/deliverables";
import DeliverablesPanel from "../components/DeliverablesPanel";
import AppShell from "../components/AppShell";
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  LinkIcon,
  PlusIcon,
  SendIcon,
} from "../components/Icons";
import { formatMoney } from "../lib/money";
import { milestoneText, milestoneTone, statusText, statusTone } from "../lib/status";
import { reviewProject } from "../api/projects";
import Stars from "../components/Stars";
import { useAuth } from "../auth/AuthContext";

export default function ProjectDetail() {
  const { id } = useParams();
  const projectId = Number(id);
  const [project, setProject] = useState<Project | null>(null);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [viewerRole, setViewerRole] = useState<"client" | "freelancer">("freelancer");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({ title: "", freelancerName: "", freelancerEmail: "", scopeSummary: "" });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [msForm, setMsForm] = useState({ title: "", amount: "", deliverables: "", acceptanceCriteria: "" });
  const [msError, setMsError] = useState<string | null>(null);
  const [msSaving, setMsSaving] = useState(false);

  useEffect(() => {
    getProject(projectId)
      .then(setProject)
      .catch((e) => setError((e as ApiError).error?.message ?? "failed to load"));
  }, [projectId]);

  async function refreshDeliverables() {
    try {
      const res = await listDeliverables(projectId);
      setDeliverables(res.deliverables);
      setViewerRole(res.viewerRole);
    } catch {
      // A project that is still a draft has nothing to list; not worth an alert.
    }
  }

  useEffect(() => {
    if (!projectId) return;
    refreshDeliverables();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  // Keep milestone statuses fresh after a client approves work from the share page.
  async function refreshAll() {
    const [p] = await Promise.all([getProject(projectId), refreshDeliverables()]);
    setProject(p);
  }

  useEffect(() => {
    if (!project) return;
    setForm({
      title: project.title,
      freelancerName: project.freelancerName,
      freelancerEmail: project.freelancerEmail,
      scopeSummary: project.scopeSummary,
    });
  }, [project]);

  async function handleSend() {
    setError(null);
    try {
      await sendProject(projectId);
      setProject(await getProject(projectId));
    } catch (e) {
      setError((e as ApiError).error?.message ?? "failed to send");
    }
  }

  async function handleSave() {
    setFormError(null);
    setSaved(false);
    setSaving(true);
    try {
      setProject(await updateProject(projectId, form));
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      const apiErr = (e as ApiError).error;
      setFormError(Object.values(apiErr?.fields ?? {})[0] ?? apiErr?.message ?? "failed to save");
    } finally {
      setSaving(false);
    }
  }

  function editForm(patch: Partial<typeof form>) {
    setSaved(false);
    setForm((f) => ({ ...f, ...patch }));
  }

  async function handleAddMilestone() {
    setMsError(null);
    setMsSaving(true);
    try {
      await createMilestone(projectId, {
        title: msForm.title,
        deliverables: msForm.deliverables,
        acceptanceCriteria: msForm.acceptanceCriteria,
        amountCents: Math.round(parseFloat(msForm.amount) * 100), // dollars -> cents
      });
      setMsForm({ title: "", amount: "", deliverables: "", acceptanceCriteria: "" });
      setProject(await getProject(projectId));
    } catch (e) {
      const apiErr = (e as ApiError).error;
      setMsError(Object.values(apiErr?.fields ?? {})[0] ?? apiErr?.message ?? "failed to add milestone");
    } finally {
      setMsSaving(false);
    }
  }

  async function handleDeleteMilestone(mid: number) {
    try {
      await deleteMilestone(projectId, mid);
      setProject(await getProject(projectId));
    } catch (e) {
      setMsError((e as ApiError).error?.message ?? "failed to delete");
    }
  }

  async function handleUnlock() {
    try {
      setProject(await unlockProject(projectId));
    } catch (e) {
      setError((e as ApiError).error?.message ?? "failed to unlock");
    }
  }

  if (error && !project) {
    return (
      <AppShell>
        <header className="page-hero">
          <div>
            <Link to="/projects" className="back-link">
              <ArrowLeftIcon size={14} />
              All projects
            </Link>
            <p className="eyebrow">Project</p>
            <h1 className="page-title">Project unavailable</h1>
            <p className="page-sub">{error}</p>
          </div>
        </header>
        <Link to="/projects" className="btn">Back to projects</Link>
      </AppShell>
    );
  }

  if (!project) {
    return (
      <AppShell>
        <header className="page-hero">
          <div style={{ width: "100%" }}>
            <div className="skeleton" style={{ height: 88, width: "100%" }} />
          </div>
        </header>
      </AppShell>
    );
  }

  const milestones = project.milestones ?? [];
  const total = milestones.reduce((sum, m) => sum + m.amountCents, 0);
  const currency = milestones[0]?.currency ?? "USD";
  const canSend = project.status === "draft" && milestones.length > 0;
  const editable = project.status === "draft" || project.status === "sent";
  const shareLink = project.shareToken
    ? `${window.location.origin}/share/${project.shareToken}`
    : null;

  async function handleCopy() {
    if (!shareLink) return;
    await navigator.clipboard.writeText(shareLink);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <AppShell>
      <header className="page-hero">
        <div>
          <Link to="/projects" className="back-link">
            <ArrowLeftIcon size={14} />
            All projects
          </Link>
          <p className="eyebrow">{project.freelancerName}</p>
          <div className="title-row">
            <h1 className="page-title">{project.title || "Untitled project"}</h1>
            <span className={`pill pill-${statusTone(project.status)}`}>{statusText(project.status)}</span>
          </div>
          <p className="page-sub">{project.freelancerEmail}</p>
        </div>
        <div className="page-actions">
          {project.status === "draft" && (
            <>
              {!canSend && <span className="block-meta">Add a milestone to send</span>}
              <button
                className="btn btn-primary"
                onClick={handleSend}
                disabled={!canSend}
                title={canSend ? undefined : "Add at least one milestone first"}
              >
                <SendIcon size={15} />
                Send to client
              </button>
            </>
          )}
        </div>
      </header>

      {error && <p className="alert" role="alert">{error}</p>}

      {shareLink && project.status !== "draft" && (
        <div className="share-link">
          <span className="share-link-label">
            <LinkIcon size={15} />
            Share link
          </span>
          <code>{shareLink}</code>
          <button className="btn btn-sm" onClick={handleCopy} type="button">
            {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
            {copied ? "Copied" : "Copy"}
          </button>
          <a className="btn btn-sm" href={shareLink} target="_blank" rel="noreferrer">
            <ExternalLinkIcon size={14} />
            Open
          </a>
        </div>
      )}

      {project.status === "revision_requested" && (
        <div className="revision-banner">
          <div>
            <strong>Client requested changes</strong>
            <p>{project.editRequestNote || "No note provided."}</p>
          </div>
          <button className="btn btn-primary" onClick={handleUnlock}>Unlock editing</button>
        </div>
      )}

      <div className="detail-grid">
        <div className="detail-stack">
          <section className="block">
            <div className="block-head">
              <div>
                <h2>Details</h2>
                <p className="block-sub">What the client sees on the share link.</p>
              </div>
            </div>
            <div className="form-stack">
              <label className="field">
                Title
                <input
                  value={form.title}
                  onChange={(e) => editForm({ title: e.target.value })}
                  maxLength={200}
                  disabled={!editable}
                  placeholder="Landing page redesign"
                />
              </label>
              <div className="field-grid">
                <label className="field">
                  Freelancer name
                  <input
                    value={form.freelancerName}
                    onChange={(e) => editForm({ freelancerName: e.target.value })}
                    disabled={!editable}
                    required
                  />
                </label>
                <label className="field">
                  Freelancer email
                  <input
                    value={form.freelancerEmail}
                    onChange={(e) => editForm({ freelancerEmail: e.target.value })}
                    type="email"
                    disabled={!editable}
                    required
                  />
                </label>
              </div>
              <label className="field">
                Scope summary
                <textarea
                  rows={4}
                  value={form.scopeSummary}
                  onChange={(e) => editForm({ scopeSummary: e.target.value })}
                  disabled={!editable}
                  placeholder="One paragraph the client sees as the scope of work."
                />
              </label>
              {formError && <p className="alert" role="alert">{formError}</p>}
              <div className="form-actions">
                {editable ? (
                  <>
                    <span className="save-note" role="status" aria-live="polite">
                      {saved ? (
                        <>
                          <CheckIcon size={14} /> Saved
                        </>
                      ) : (
                        ""
                      )}
                    </span>
                    <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                      {saving ? "Saving…" : "Save changes"}
                    </button>
                  </>
                ) : (
                  <span className="block-meta">Locked after client approval</span>
                )}
              </div>
            </div>
          </section>

          <section className="block">
            <div className="block-head"><h2>Original request</h2></div>
            <blockquote className="quote">{project.rawRequest}</blockquote>
          </section>
        </div>

        <section className="block">
          <div className="block-head">
            <div>
              <h2>Milestones</h2>
              <p className="block-sub">Payment steps the client approves up front.</p>
            </div>
            <span className="block-meta">
              {milestones.length} {milestones.length === 1 ? "payment" : "payments"}
            </span>
          </div>

          {milestones.length === 0 ? (
            <p className="empty">No milestones yet. Add the first payment step below.</p>
          ) : (
            <>
              <ol className="milestone-list">
                {milestones.map((m, i) => (
                  <li className="milestone-item" key={m.id}>
                    <span className="milestone-index">{i + 1}</span>
                    <div className="milestone-body">
                      <h3>{m.title}</h3>
                      {m.deliverables && <p>{m.deliverables}</p>}
                      {m.acceptanceCriteria && (
                        <span className="milestone-meta">Accepted when: {m.acceptanceCriteria}</span>
                      )}
                    </div>
                    <div className="ms-side">
                      <span className="milestone-amount">{formatMoney(m.amountCents, m.currency)}</span>
                      <span className={`pill pill-${milestoneTone(m.status)}`}>{milestoneText(m.status)}</span>
                      {editable && m.status === "pending" && (
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteMilestone(m.id)}>
                          Delete
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
              <div className="ms-total">
                <span>Project total</span>
                <strong>{formatMoney(total, currency)}</strong>
              </div>
            </>
          )}

          {editable ? (
            <details className="ms-add">
              <summary>
                <PlusIcon size={15} />
                Add milestone
              </summary>
              <div className="form-stack">
                <div className="field-grid">
                  <label className="field">
                    Title
                    <input
                      value={msForm.title}
                      onChange={(e) => setMsForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="Design handoff"
                      required
                    />
                  </label>
                  <label className="field">
                    Amount ({currency})
                    <input
                      value={msForm.amount}
                      onChange={(e) => setMsForm((f) => ({ ...f, amount: e.target.value }))}
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="500.00"
                      required
                    />
                  </label>
                </div>
                <label className="field">
                  Deliverables
                  <textarea
                    rows={3}
                    value={msForm.deliverables}
                    onChange={(e) => setMsForm((f) => ({ ...f, deliverables: e.target.value }))}
                    placeholder="What the client receives for this payment."
                  />
                </label>
                <label className="field">
                  Acceptance criteria
                  <textarea
                    rows={3}
                    value={msForm.acceptanceCriteria}
                    onChange={(e) => setMsForm((f) => ({ ...f, acceptanceCriteria: e.target.value }))}
                    placeholder="How the client knows it's done."
                  />
                </label>
                {msError && <p className="alert" role="alert">{msError}</p>}
                <div className="form-actions">
                  <button className="btn btn-primary" onClick={handleAddMilestone} disabled={msSaving}>
                    {msSaving ? "Adding…" : "Add milestone"}
                  </button>
                </div>
              </div>
            </details>
          ) : (
            <p className="block-meta">Milestones are locked once the client approves.</p>
          )}
        </section>
      </div>

      {project.status !== "draft" && (
        <DeliverablesPanel
          projectId={project.id}
          viewerRole={viewerRole}
          milestones={milestones}
          deliverables={deliverables}
          onChanged={refreshAll}
          allowSubmit={project.status === "approved" || project.status === "in_progress"}
        />
      )}

      {project.status === "complete" && (
        <ReviewSection project={project} onChanged={refreshAll} />
      )}
    </AppShell>
  );
}

function ReviewSection({ project, onChanged }: { project: Project; onChanged: () => Promise<void> }) {
  const { user } = useAuth();
  const isClient = user?.role === "client";
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const existing = project.review;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (rating < 1) {
      setError("Pick a rating from 1 to 5 stars.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await reviewProject(project.id, { rating, comment: comment.trim() });
      setRating(0);
      setComment("");
      await onChanged();
    } catch (err) {
      const apiErr = (err as ApiError).error;
      setError(Object.values(apiErr?.fields ?? {})[0] ?? apiErr?.message ?? "failed to save review");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="block">
      <div className="block-head">
        <div>
          <h2>Review</h2>
          <p className="block-sub">
            {existing
              ? "Feedback left for the freelancer on this completed project."
              : isClient
                ? "Rate the freelancer and share how the project went."
                : "Your client can leave a review once the project is complete."}
          </p>
        </div>
      </div>

      {existing ? (
        <div className="review-card">
          <div className="review-card-top">
            <Stars value={existing.rating} />
          </div>
          {existing.comment && <p className="review-comment">{existing.comment}</p>}
        </div>
      ) : isClient ? (
        <form className="review-form" onSubmit={submit}>
          <div className="field">
            Rating
            <Stars value={rating} size={22} onChange={setRating} />
          </div>
          <label className="field">
            Comment
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="What went well? Anything future clients should know?"
            />
          </label>
          {error && <p className="alert" role="alert">{error}</p>}
          <div className="form-actions">
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? "Posting…" : "Post review"}
            </button>
          </div>
        </form>
      ) : (
        <p className="block-meta">No review yet.</p>
      )}
    </section>
  );
}
