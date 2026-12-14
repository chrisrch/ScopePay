import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getHealth, type HealthResponse } from "../api/client";
import { useAuth } from "../auth/AuthContext";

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
      <header className="landing-hero">
        <div className="landing-mark">S</div>
        <p className="eyebrow">Proposals · Milestones · Payments</p>
        <h1 className="landing-title">Freelance projects, agreed before work starts.</h1>
        <p className="landing-sub">
          Turn a client's message into a scoped proposal with milestone payments, share a single link,
          and collect each approved deliverable — paid directly to your PayPal.
        </p>

        <div className="landing-actions">
          {!loading && user ? (
            <>
              <Link to="/projects" className="btn btn-primary">Open workspace</Link>
              <Link to="/deliverables" className="btn">Review deliverables</Link>
            </>
          ) : (
            <>
              <button className="btn btn-primary" onClick={() => navigate("/login")}>
                Sign in
              </button>
              <Link to="/register" className="btn">Create account</Link>
            </>
          )}
        </div>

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
      </header>

      <section className="feature-grid">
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
      </section>
    </main>
  );
}