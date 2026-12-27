import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { createProject } from "../api/projects";
import AppShell from "../components/AppShell";
import { ArrowLeftIcon } from "../components/Icons";
import type { ApiError } from "../api/client";

export default function NewProject() {
  const [searchParams] = useSearchParams();
  const [freelancerName, setFreelancerName] = useState(() => searchParams.get("freelancerName") ?? "");
  const [freelancerEmail, setFreelancerEmail] = useState(() => searchParams.get("freelancerEmail") ?? "");
  const [rawRequest, setRawRequest] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const p = await createProject({ freelancerName, freelancerEmail, rawRequest });
      navigate(`/projects/${p.id}`);
    } catch (err) {
      const apiErr = (err as ApiError).error;
      setError(Object.values(apiErr?.fields ?? {})[0] ?? apiErr?.message ?? "failed to create");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="form-shell">
        <header className="page-hero">
          <div>
            <Link to="/projects" className="back-link">
              <ArrowLeftIcon size={14} />
              All projects
            </Link>
            <p className="eyebrow">New proposal</p>
            <h1 className="page-title">New project</h1>
            <p className="page-sub">
              Paste what the client asked for. Next step is breaking it into milestones.
            </p>
          </div>
        </header>

        <form onSubmit={submit} className="block">
          <div className="block-head">
            <div>
              <h2>Project details</h2>
              <p className="block-sub">The client is the person who will review and approve this proposal.</p>
            </div>
          </div>

          <div className="form-stack">
            <div className="field-grid">
              <label className="field">
                Client name
                <input
                  value={freelancerName}
                  onChange={(e) => setFreelancerName(e.target.value)}
                  required
                  maxLength={120}
                  placeholder="Andrew"
                />
              </label>
              <label className="field">
                Client email
                <input
                  value={freelancerEmail}
                  onChange={(e) => setFreelancerEmail(e.target.value)}
                  type="email"
                  required
                  placeholder="billing@scopepay.com"
                />
                <span className="field-hint">Only this email can open the share link and approve.</span>
              </label>
            </div>

            <label className="field">
              Client request
              <textarea
                value={rawRequest}
                onChange={(e) => setRawRequest(e.target.value)}
                required
                minLength={10}
                rows={7}
                placeholder="Paste the client's message or brief here…"
              />
              <span className="field-hint">
                Keep it verbatim — the original wording is part of the proposal record.
              </span>
            </label>

            {error && <p className="alert" role="alert">{error}</p>}

            <div className="form-actions">
              <Link to="/projects" className="btn btn-ghost">Cancel</Link>
              <button className="btn btn-primary" disabled={submitting}>
                {submitting ? "Creating…" : "Create project"}
              </button>
            </div>
          </div>
        </form>

        <section className="block">
          <div className="block-head">
            <h2>What happens next</h2>
          </div>
          <ol className="step-list">
            <li>
              <span className="step-num">1</span>
              <div>
                <strong>Add milestones</strong>
                <p>Split the work into payment steps with amounts and acceptance criteria.</p>
              </div>
            </li>
            <li>
              <span className="step-num">2</span>
              <div>
                <strong>Send the share link</strong>
                <p>Your client signs in with their email, then approves or requests changes.</p>
              </div>
            </li>
            <li>
              <span className="step-num">3</span>
              <div>
                <strong>Submit and get approved</strong>
                <p>Attach work per milestone; each approval closes that milestone.</p>
              </div>
            </li>
          </ol>
        </section>
      </div>
    </AppShell>
  );
}
