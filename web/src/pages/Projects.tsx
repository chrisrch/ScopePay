import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { type ApiError } from "../api/client";
import AppShell from "../components/AppShell";
import { ArrowRightIcon, FolderIcon, PlusIcon } from "../components/Icons";
import { listProjects, type Project } from "../api/projects";
import { useAuth } from "../auth/AuthContext";
import { formatMoney } from "../lib/money";
import { statusText, statusTone } from "../lib/status";

export default function Projects() {
  const { user } = useAuth();
  const [items, setItems] = useState<Project[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // user is null until /auth/me resolves, so role is unknown on first render.
  const roleKnown = user !== null;
  const isFreelancer = user?.role === "freelancer";

  useEffect(() => {
    listProjects()
      .then(setItems)
      .catch((e) => setError((e as ApiError).error?.message ?? "failed to load"));
  }, []);

  function totalCents(p: Project) {
    return (p.milestones ?? []).reduce((sum, m) => sum + m.amountCents, 0);
  }

  // Freelancers review a proposal on the share page and cannot open the project
  // workspace at all — the backend forbids it. Clients open the detail workspace
  // where they can edit scope and milestones.
  function projectHref(p: Project): string | null {
    if (isFreelancer) {
      return p.shareToken ? `/share/${p.shareToken}` : null;
    }
    return `/projects/${p.id}`;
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
    <AppShell>
      <header className="page-hero">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1 className="page-title">Projects</h1>
          <p className="page-sub">
            {!roleKnown
              ? "Loading your proposals…"
              : items
                ? isFreelancer
                  ? `${stats.total} ${stats.total === 1 ? "proposal" : "proposals"} you were invited to review`
                  : `${stats.total} ${stats.total === 1 ? "proposal" : "proposals"} with milestone payments`
                : "Loading your proposals…"}
          </p>
        </div>
        {!isFreelancer && (
          <Link to="/projects/new" className="btn btn-primary">
            <PlusIcon size={16} />
            New project
          </Link>
        )}
      </header>

      {error && <p className="alert" role="alert">{error}</p>}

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
        <div className="project-grid" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <div className="skeleton skeleton-card" key={i} />)}
        </div>
      )}

      {items && items.length > 0 && (
        <>
          <div className="project-toolbar">
            <span className="project-toolbar-label">
              {isFreelancer ? "Invitations to review" : "All proposals"}
            </span>
          </div>
          <div className="project-grid">
            {items.map((p) => {
              const milestones = p.milestones ?? [];
              const href = projectHref(p);

              const body = (
                <>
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
                    {href && (
                      <span className="project-card-arrow">
                        <ArrowRightIcon size={16} />
                      </span>
                    )}
                  </div>
                </>
              );

              // A malformed row (freelancer invited to a project with no share
              // token) has nowhere to go, so it renders as a plain card.
              if (!href) {
                return <div className="project-card is-static" key={p.id}>{body}</div>;
              }

              return (
                <Link to={href} className="project-card" key={p.id}>
                  {body}
                </Link>
              );
            })}
          </div>
        </>
      )}

      {roleKnown && isFreelancer && items?.length === 0 && (
        <div className="empty-state">
          <span className="empty-state-icon" aria-hidden="true"><FolderIcon size={20} /></span>
          <h2>No projects yet</h2>
          <p>When a client shares a proposal with you, it will appear here.</p>
          <p>Nothing is waiting on you right now.</p>
        </div>
      )}

      {roleKnown && !isFreelancer && items?.length === 0 && (
        <div className="empty-state">
          <span className="empty-state-icon" aria-hidden="true"><FolderIcon size={20} /></span>
          <h2>No projects yet</h2>
          <p>Start with the client's request — you can turn it into scoped milestones next.</p>
          <Link to="/projects/new" className="btn btn-primary">
            <PlusIcon size={16} />
            Create your first project
          </Link>
        </div>
      )}
    </AppShell>
  );
}
