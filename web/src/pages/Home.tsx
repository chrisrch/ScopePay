import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getHealth, type HealthResponse } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { ArrowRightIcon } from "../components/Icons";

export default function Home() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setHealthError(false);
    try {
      setHealth(await getHealth());
    } catch {
      setHealthError(true);
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main className="landing">
      <nav className="landing-nav" aria-label="Primary">
        <Link to="/" className="ui-brand">
          <span className="ui-mark" aria-hidden="true">S</span>
          <span className="ui-brand-text">ScopePay</span>
        </Link>

        <div className="landing-nav-actions">
          {!loading && user ? (
            <Link to="/projects" className="btn btn-primary">Open workspace</Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">Sign in</Link>
              <Link to="/register" className="btn btn-primary">Create account</Link>
            </>
          )}
        </div>
      </nav>

      <header className="landing-hero">
        <div className="landing-copy">
          <div className="landing-mark" aria-hidden="true">S</div>
          <p className="eyebrow">Proposals · Milestones · Payments</p>
          <h1 className="landing-title">Freelance projects, agreed before work starts.</h1>
          <p className="landing-sub">
            Turn a client's message into a scoped proposal with milestone payments, share a single
            link, and collect each approved deliverable — paid directly to your PayPal.
          </p>

          <div className="landing-actions">
            {!loading && user ? (
              <>
                <Link to="/projects" className="btn btn-primary">
                  Open workspace
                  <ArrowRightIcon size={16} />
                </Link>
                <Link to="/deliverables" className="btn">Review deliverables</Link>
              </>
            ) : (
              <>
                <button className="btn btn-primary" onClick={() => navigate("/login")}>
                  Sign in
                  <ArrowRightIcon size={16} />
                </button>
                <Link to="/register" className="btn">Create account</Link>
              </>
            )}
          </div>

          <div className="landing-proof">
            <div className="status-strip">
              <span
                className={`status-dot ${healthError ? "is-bad" : health ? "is-ok" : ""}`}
                aria-hidden="true"
              />
              {healthError ? (
                <>
                  <span>API unreachable</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => void load()}>
                    Retry
                  </button>
                </>
              ) : health ? (
                <>
                  <span>API online</span>
                  <code>db: {health.db}</code>
                </>
              ) : (
                <span>Checking API…</span>
              )}
            </div>
            <span>No escrow — payments go straight to the freelancer.</span>
          </div>
        </div>

        <aside className="landing-preview" aria-label="Example proposal">
          <div className="landing-preview-head">
            <span className="landing-preview-title">
              <span className="landing-preview-dot" aria-hidden="true" />
              Landing page redesign
            </span>
            <span className="pill pill-sent">Awaiting approval</span>
          </div>

          <ul className="landing-preview-rows">
            <li className="landing-preview-row">
              <span className="milestone-index">1</span>
              <span className="landing-preview-row-main">
                <span className="landing-preview-row-title">Discovery &amp; wireframes</span>
                <span className="landing-preview-row-meta">Not started</span>
              </span>
              <span className="landing-preview-amount">$600</span>
            </li>
            <li className="landing-preview-row">
              <span className="milestone-index">2</span>
              <span className="landing-preview-row-main">
                <span className="landing-preview-row-title">Visual design</span>
                <span className="landing-preview-row-meta">Not started</span>
              </span>
              <span className="landing-preview-amount">$900</span>
            </li>
            <li className="landing-preview-row">
              <span className="milestone-index">3</span>
              <span className="landing-preview-row-main">
                <span className="landing-preview-row-title">Build &amp; handoff</span>
                <span className="landing-preview-row-meta">Not started</span>
              </span>
              <span className="landing-preview-amount">$500</span>
            </li>
          </ul>

          <div className="landing-preview-total">
            <span>Project total</span>
            <strong>$2,000</strong>
          </div>
        </aside>
      </header>

      <section className="landing-section">
        <div className="landing-section-head">
          <h2>One clear path from brief to paid.</h2>
          <p>Every project is scoped, shared, and approved in the same place.</p>
        </div>

        <div className="feature-grid">
          <article className="feature">
            <div className="feature-icon">1</div>
            <h3>Scope it</h3>
            <p>Paste the client brief, then split it into milestones with amounts and acceptance criteria.</p>
          </article>
          <article className="feature">
            <div className="feature-icon">2</div>
            <h3>Send one link</h3>
            <p>The client signs in with their email, reads the proposal, and approves or requests changes.</p>
          </article>
          <article className="feature">
            <div className="feature-icon">3</div>
            <h3>Deliver &amp; get paid</h3>
            <p>Submit files or demo links per milestone. Approval closes the milestone; payment goes to you.</p>
          </article>
        </div>
      </section>

      <section className="landing-cta">
        <div>
          <h2>Ready to send your next proposal?</h2>
          <p>Create an account and scope the first milestone in a couple of minutes.</p>
        </div>
        <div className="landing-actions" style={{ marginTop: 0 }}>
          {!loading && user ? (
            <Link to="/projects" className="btn btn-primary">
              Open workspace
              <ArrowRightIcon size={16} />
            </Link>
          ) : (
            <>
              <Link to="/register" className="btn btn-primary">
                Create account
                <ArrowRightIcon size={16} />
              </Link>
              <Link to="/login" className="btn">Sign in</Link>
            </>
          )}
        </div>
      </section>

      <footer className="landing-foot">
        <span>ScopePay — proposals, milestones, and reviewed deliverables.</span>
        <span>Payments are made directly to the freelancer's PayPal account.</span>
      </footer>
    </main>
  );
}
