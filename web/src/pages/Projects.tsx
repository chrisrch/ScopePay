import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { type ApiError } from "../api/client";
import AppNav from "../components/AppNav";
import { listProjects, type Project } from "../api/projects";
import { formatMoney } from "../lib/money";
import { statusText, statusTone } from "../lib/status";

export default function Projects() {
  const [items, setItems] = useState<Project[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listProjects()
      .then(setItems)
      .catch((e) => setError((e as ApiError).error?.message ?? "failed to load"));
  }, []);

  function totalCents(p: Project) {
    return (p.milestones ?? []).reduce((sum, m) => sum + m.amountCents, 0);
  }

  const stats = useMemo(() => {
    const list = items ?? [];
    const active = list.filter((p) => p.status === "approved" || p.status === "in_progress").length;
    const awaiting = list.filter((p) => p.status === "sent").length;
    const value = list
      .filter((p) => p.status !== "draft")
      .reduce((sum, p) => sum + totalCents(p), 0);
    return { total: list.length, active, awaiting, value };
  }, [items]);

  const currency = items?.[0]?.milestones?.[0]?.currency ?? "USD";

  return (
    <main className="ui-shell">
      <AppNav />

      <header className="page-hero">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1 className="page-title">Projects</h1>
          <p className="page-sub">
            {items
              ? `${stats.total} ${stats.total === 1 ? "proposal" : "proposals"} with milestone payments`
              : "Loading your proposals…"}
          </p>
        </div>
        <Link to="/projects/new" className="btn btn-primary">New project</Link>
      </header>

      {error && <p className="alert">{error}</p>}

      {items && items.length > 0 && (
        <div className="stats-row">
          <div className="stat">
            <span className="stat-label">Proposals</span>
            <span className="stat-value">{stats.total}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Awaiting approval</span>
            <span className="stat-value">{stats.awaiting}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Active work</span>
            <span className="stat-value">{stats.active}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Contracted value</span>
            <span className="stat-value">{formatMoney(stats.value, currency)}</span>
          </div>
        </div>
      )}

      {!items && !error && (
        <div className="project-grid">
          {[0, 1, 2, 3].map((i) => <div className="skeleton skeleton-card" key={i} />)}
        </div>
      )}

      {items && items.length > 0 && (
        <div className="project-grid">
          {items.map((p) => {
            const milestones = p.milestones ?? [];
            return (
              <Link to={`/projects/${p.id}`} className="project-card" key={p.id}>
                <div className="project-card-top">
                  <h2>{p.title || p.freelancerName}</h2>
                  <span className={`pill pill-${statusTone(p.status)}`}>{statusText(p.status)}</span>
                </div>
                {p.title ? (
                  p.freelancerName && p.title !== p.freelancerName ? (
                    <p className="project-card-client">{p.freelancerName}</p>
                  ) : null
                ) : (
                  <p className="project-card-client project-card-snippet">{p.rawRequest}</p>
                )}
                <div className="project-card-meta">
                  <span>
                    {milestones.length} {milestones.length === 1 ? "milestone" : "milestones"}
                    {" · "}
                    {formatMoney(totalCents(p), milestones[0]?.currency ?? "USD")}
                  </span>
                  <span className="project-card-arrow">→</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {items?.length === 0 && (
        <div className="empty-state">
          <h2>No projects yet</h2>
          <p>Start with the client's request — you can turn it into scoped milestones next.</p>
          <Link to="/projects/new" className="btn btn-primary">Create your first project</Link>
        </div>
      )}
    </main>
  );
}
