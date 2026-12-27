import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { type ApiError } from "../api/client";
import AppShell from "../components/AppShell";
import FilterChip from "../components/FilterChip";
import { ArrowRightIcon, InboxIcon, PlusIcon } from "../components/Icons";
import { useAuth } from "../auth/AuthContext";
import { listProjects, type Project } from "../api/projects";
import { listDeliverables, type Deliverable } from "../api/deliverables";
import { deliverableText, statusText, statusTone } from "../lib/status";

type ProjectDeliverables = {
  project: Project;
  deliverables: Deliverable[];
};

type Filter = "all" | "in_review" | "changes_requested" | "approved";

export default function Deliverables() {
  const { user } = useAuth();
  const isFreelancer = user?.role === "freelancer";
  const [rows, setRows] = useState<ProjectDeliverables[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    let live = true;

    listProjects()
      .then(async (projects) => {
        const withItems = await Promise.all(
          projects.map(async (project) => {
            try {
              const res = await listDeliverables(project.id);
              return { project, deliverables: res.deliverables };
            } catch {
              return { project, deliverables: [] };
            }
          }),
        );
        if (live) setRows(withItems);
      })
      .catch((e) => {
        if (live) setError((e as ApiError).error?.message ?? "failed to load");
      });

    return () => {
      live = false;
    };
  }, []);

  const flat = useMemo(
    () =>
      (rows ?? []).flatMap(({ project, deliverables }) =>
        deliverables.map((d) => ({ project, deliverable: d })),
      ),
    [rows],
  );

  const counts = useMemo(() => {
    const c = { all: flat.length, in_review: 0, changes_requested: 0, approved: 0 };
    for (const item of flat) c[item.deliverable.status] += 1;
    return c;
  }, [flat]);

  const visible = filter === "all" ? flat : flat.filter((item) => item.deliverable.status === filter);

  return (
    <AppShell>
      <header className="page-hero">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1 className="page-title">Deliverables</h1>
          <p className="page-sub">
            Work submitted against milestones, across every project.
            {counts.in_review > 0 && ` ${counts.in_review} awaiting client review.`}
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

      {flat.length > 0 && (
        <div className="stats-row">
          <div className="stat">
            <span className="stat-label">Submissions</span>
            <span className="stat-value">{counts.all}</span>
          </div>
          <div className="stat">
            <span className="stat-label">In review</span>
            <span className="stat-value">{counts.in_review}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Changes requested</span>
            <span className="stat-value">{counts.changes_requested}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Approved</span>
            <span className="stat-value">{counts.approved}</span>
          </div>
        </div>
      )}

      <div className="filter-bar" role="group" aria-label="Filter deliverables by status">
        <FilterChip label="All" count={counts.all} active={filter === "all"} onClick={() => setFilter("all")} />
        <FilterChip label="In review" count={counts.in_review} active={filter === "in_review"} onClick={() => setFilter("in_review")} />
        <FilterChip
          label="Changes requested"
          count={counts.changes_requested}
          active={filter === "changes_requested"}
          onClick={() => setFilter("changes_requested")}
        />
        <FilterChip label="Approved" count={counts.approved} active={filter === "approved"} onClick={() => setFilter("approved")} />
      </div>

      {!rows && !error && (
        <div className="inbox-list" aria-busy="true">
          {[0, 1, 2].map((i) => <div className="skeleton" style={{ height: 104 }} key={i} />)}
        </div>
      )}

      {rows && visible.length > 0 && (
        <ul className="inbox-list">
          {visible.map(({ project, deliverable }) => {
            const href = isFreelancer
              ? project.shareToken
                ? `/share/${project.shareToken}`
                : null
              : `/projects/${project.id}`;

            const body = (
              <>
                <span className={`inbox-rail is-${deliverable.status}`} aria-hidden="true" />
                <div className="inbox-main">
                  <div className="inbox-title">
                    <h3>{deliverable.title || deliverable.fileName || "Untitled submission"}</h3>
                    <span className={`pill pill-${deliverable.status}`}>{deliverableText(deliverable.status)}</span>
                  </div>
                  <p className="inbox-sub">
                    <span className="inbox-project">{project.title || project.rawRequest}</span>
                    {project.title && project.freelancerName && (
                      <>
                        <span className="dot">·</span>
                        <span>{project.freelancerName}</span>
                      </>
                    )}
                    <span className="dot">·</span>
                    <span>
                      {new Date(deliverable.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </p>
                  {deliverable.notes && <p className="inbox-notes">{deliverable.notes}</p>}
                </div>
                <div className="inbox-side">
                  <span className={`pill pill-${statusTone(project.status)}`}>{statusText(project.status)}</span>
                  {href && (
                    <span className="inbox-arrow">
                      <ArrowRightIcon size={16} />
                    </span>
                  )}
                </div>
              </>
            );

            return (
              <li key={`${project.id}-${deliverable.id}`}>
                {href ? (
                  <Link to={href} className="inbox-item">
                    {body}
                  </Link>
                ) : (
                  <div className="inbox-item is-static">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {rows && flat.length === 0 && (
        <div className="empty-state">
          <span className="empty-state-icon" aria-hidden="true"><InboxIcon size={20} /></span>
          <h2>No deliverables yet</h2>
          <p>
            Once a proposal is approved, submit work against a milestone from the project page and it will show up here.
          </p>
          <Link to="/projects" className="btn btn-primary">Go to projects</Link>
        </div>
      )}

      {rows && flat.length > 0 && visible.length === 0 && (
        <div className="empty-state">
          <span className="empty-state-icon" aria-hidden="true"><InboxIcon size={20} /></span>
          <h2>Nothing {filter.replace("_", " ")}</h2>
          <p>Switch the filter to see the rest of your deliverables.</p>
          <button className="btn" onClick={() => setFilter("all")}>Show all</button>
        </div>
      )}
    </AppShell>
  );
}
