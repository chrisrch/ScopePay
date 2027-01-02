import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { ApiError } from "../api/client";
import { approveShare, getShare, requestChanges, type ShareProject } from "../api/share";
import AppShell from "../components/AppShell";
import DeliverablesPanel from "../components/DeliverablesPanel";
import ReviewSection from "../components/ReviewSection";
import { ArrowLeftIcon, CheckIcon } from "../components/Icons";
import { useAuth } from "../auth/AuthContext";
import { formatMoney } from "../lib/money";
import { milestoneText, milestoneTone, statusText, statusTone } from "../lib/status";

function PublicBar() {
  return (
    <div className="ui-topbar share-public-bar">
      <Link to="/" className="ui-brand">
        <span className="ui-mark" aria-hidden="true">S</span>
        ScopePay
      </Link>
      <div className="ui-nav">
        <Link to="/login" className="btn btn-ghost btn-sm">Sign in</Link>
        <Link to="/register" className="btn btn-primary btn-sm">Create account</Link>
      </div>
    </div>
  );
}

export default function Share() {
  const { token } = useParams();
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<ShareProject | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [showRequest, setShowRequest] = useState(false);

  async function refresh() {
    if (!token) return;
    setData(await getShare(token));
  }

  useEffect(() => {
    if (!token || authLoading) return;
    if (!user) {
      setData(null);
      return;
    }
    setError(null);
    getShare(token)
      .then(setData)
      .catch((e) => setError((e as ApiError).error?.message ?? "proposal not found"));
  }, [token, user, authLoading]);

  async function handleApprove() {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      setData(await approveShare(token));
    } catch (e) {
      setError((e as ApiError).error?.message ?? "failed to approve");
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestChanges() {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      setData(await requestChanges(token, note));
      setShowRequest(false);
      setNote("");
    } catch (e) {
      setError((e as ApiError).error?.message ?? "failed to request changes");
    } finally {
      setBusy(false);
    }
  }

  const backLink = (
    <Link to="/projects" className="back-link">
      <ArrowLeftIcon size={14} />
      All projects
    </Link>
  );

  // Logged out: share links still resolve through the public bar, with the
  // sign-in CTA coming back to this proposal.
  if (!authLoading && !user) {
    return (
      <main className="ui-shell share-page">
        <PublicBar />
        <div className="empty-state share-signin">
          <span className="empty-state-icon" aria-hidden="true"><CheckIcon size={20} /></span>
          <h2>Sign in to view this proposal</h2>
          <p>The share link opens for the client and the invited freelancer.</p>
          <Link to="/login" state={{ from: `/share/${token}` }} className="btn btn-primary">
            Sign in
          </Link>
        </div>
      </main>
    );
  }

  if ((authLoading || !data) && !error) {
    return (
      <AppShell>
        <div className="share-wrap">
          <header className="page-hero">
            <div>
              {backLink}
              <div className="skeleton" style={{ height: 28, width: "min(320px, 70%)", marginBottom: 8 }} />
              <div className="skeleton" style={{ height: 16, width: "min(420px, 90%)" }} />
            </div>
          </header>
          <div className="skeleton share-loading" />
        </div>
      </AppShell>
    );
  }

  if (error && !data) {
    return (
      <AppShell>
        <div className="share-wrap">
          <header className="page-hero">
            <div>
              {backLink}
              <p className="eyebrow">Project proposal</p>
              <h1 className="page-title">Proposal unavailable</h1>
              <p className="page-sub">{error}</p>
            </div>
          </header>
        </div>
      </AppShell>
    );
  }

  if (!data) return null;

  const total = data.milestones.reduce((sum, m) => sum + m.amountCents, 0);
  const currency = data.milestones[0]?.currency ?? "USD";

  return (
    <AppShell>
      <div className="share-wrap">
        <header className="page-hero">
          <div>
            {backLink}
            <p className="eyebrow">Project proposal</p>
            <div className="title-row">
              <h1 className="page-title">{data.title || "Untitled project"}</h1>
              <span className={`pill pill-${statusTone(data.status)}`}>{statusText(data.status)}</span>
              <span className="pill pill-role">
                {data.viewerRole === "client" ? "Client view" : "Freelancer view"}
              </span>
            </div>
            <p className="page-sub">Prepared for {data.freelancerName}</p>
          </div>
        </header>

        {error && <p className="alert" role="alert">{error}</p>}

        {data.scopeSummary && (
          <section className="block">
            <div className="block-head"><h2>Scope</h2></div>
            <p className="share-scope">{data.scopeSummary}</p>
          </section>
        )}

        <section className="block share-block">
          <div className="block-head">
            <h2>Milestones</h2>
            <span className="block-meta">
              {data.milestones.length} {data.milestones.length === 1 ? "payment" : "payments"}
            </span>
          </div>

          {data.milestones.length === 0 ? (
            <p className="empty">No milestones defined yet.</p>
          ) : (
            <>
              <ol className="milestone-list">
                {data.milestones.map((m, i) => (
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
                    </div>
                  </li>
                ))}
              </ol>

              <div className="share-total">
                <span>Project total</span>
                <strong>{formatMoney(total, currency)}</strong>
              </div>
            </>
          )}
        </section>

        {data.status !== "draft" && data.status !== "sent" && (
          <DeliverablesPanel
            projectId={data.id}
            viewerRole={data.viewerRole}
            milestones={data.milestones}
            deliverables={data.deliverables}
            onChanged={refresh}
            allowSubmit={data.status === "approved" || data.status === "in_progress"}
          />
        )}

        <div className="share-actions">
          {data.status === "sent" && data.viewerRole === "freelancer" && (
            <>
              <div className="share-actions-copy">
                <strong>Ready to proceed?</strong>
                <p>Approving confirms the scope and milestone amounts above.</p>
              </div>

              <div className="share-action-buttons">
                <button className="btn btn-primary" onClick={handleApprove} disabled={busy}>
                  {busy ? "Approving…" : "Approve proposal"}
                </button>

                {!showRequest && (
                  <button className="btn" onClick={() => setShowRequest(true)}>Request changes</button>
                )}
              </div>
            </>
          )}

          {data.status === "sent" && data.viewerRole === "client" && (
            <>
              <div className="share-actions-copy">
                <strong>Sent to {data.freelancerName}</strong>
                <p>Waiting for review and approval. You can still request changes.</p>
              </div>
              <button className="btn" onClick={() => setShowRequest(true)}>Request changes</button>
            </>
          )}

          {showRequest && (
            <div className="share-request">
              <label className="field">
                What should change?
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. split milestone 2, and add a final QA pass"
                  maxLength={2000}
                />
              </label>
              <div className="form-actions">
                <button className="btn btn-ghost" onClick={() => setShowRequest(false)}>Cancel</button>
                <button className="btn btn-primary" onClick={handleRequestChanges} disabled={busy}>
                  {busy ? "Sending…" : "Send request"}
                </button>
              </div>
            </div>
          )}

          {data.status === "approved" && (
            <>
              <div className="share-approved">
                <span className="share-check"><CheckIcon size={14} /></span>
                Proposal approved — milestones can now be invoiced.
              </div>

              {!showRequest && (
                <button className="btn" onClick={() => setShowRequest(true)}>Request changes</button>
              )}
            </>
          )}

          {data.status === "revision_requested" && (
            <div className="share-actions-copy">
              <strong>Changes requested</strong>
              <p>Waiting for the freelancer to reopen the proposal and revise it.</p>
              {data.editRequestNote && <p className="block-meta">Your note: {data.editRequestNote}</p>}
            </div>
          )}

          {data.status === "draft" && (
            <div className="share-actions-copy">
              <strong>Not sent yet</strong>
              <p>The freelancer still needs to send this proposal.</p>
            </div>
          )}

          {data.status === "in_progress" && (
            <div className="share-actions-copy">
              <strong>Work in progress</strong>
              <p>Milestone payments are collected as work is completed.</p>
            </div>
          )}

          {data.status === "complete" && (
            <div className="share-approved">
              <span className="share-check"><CheckIcon size={14} /></span>
              Project complete.
            </div>
          )}
        </div>

        {data.status === "complete" && (
          <ReviewSection
            projectId={data.id}
            viewerRole={data.viewerRole}
            reviews={data.reviews}
            onChanged={refresh}
          />
        )}

        <p className="share-footnote">
          Payments are processed through the payment API directly to the freelancer. ScopePay does not
          hold or escrow funds.
        </p>
      </div>
    </AppShell>
  );
}
