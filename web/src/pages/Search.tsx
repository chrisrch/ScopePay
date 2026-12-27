import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { type ApiError } from "../api/client";
import {
  searchAll,
  searchProjects,
  searchUsers,
  type Paginated,
  type ProjectResult,
  type SearchAllResult,
  type UserResult,
} from "../api/search";
import AppShell from "../components/AppShell";
import Pagination from "../components/Pagination";
import { ArrowRightIcon, FolderIcon, SearchIcon, UsersIcon } from "../components/Icons";
import { useAuth } from "../auth/AuthContext";
import { statusText, statusTone } from "../lib/status";

type Scope = "all" | "projects" | "users";

const SCOPES: { value: Scope; label: string }[] = [
  { value: "all", label: "All" },
  { value: "projects", label: "Projects" },
  { value: "users", label: "Users" },
];

type Results =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "all"; res: SearchAllResult }
  | { kind: "users"; res: Paginated<UserResult> }
  | { kind: "projects"; res: Paginated<ProjectResult> }
  | { kind: "error"; message: string };

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function parseScope(value: string | null): Scope {
  return value === "projects" || value === "users" ? value : "all";
}

function parsePage(value: string | null): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export default function Search() {
  const { user } = useAuth();
  const isFreelancer = user?.role === "freelancer";
  const [params, setParams] = useSearchParams();

  const q = params.get("q") ?? "";
  const id = params.get("id") ?? "";
  const scope = parseScope(params.get("scope"));
  const page = parsePage(params.get("page"));

  const [nameInput, setNameInput] = useState(q);
  const [idInput, setIdInput] = useState(id);
  const [state, setState] = useState<Results>({ kind: "idle" });
  const requestId = useRef(0);

  // Keep the inputs in sync when the URL changes (back/forward, tab switch).
  useEffect(() => {
    setNameInput(q);
    setIdInput(id);
  }, [q, id]);

  useEffect(() => {
    const name = q.trim();
    const userId = id.trim();
    if (!name && !userId) {
      setState({ kind: "idle" });
      return;
    }

    const rid = ++requestId.current;
    setState({ kind: "loading" });

    const base = { id: userId || undefined, name: name || undefined };
    const run =
      scope === "users"
        ? searchUsers({ ...base, page, limit: 10 }).then((res): Results => ({ kind: "users", res }))
        : scope === "projects"
          ? searchProjects({ ...base, page, limit: 10 }).then((res): Results => ({ kind: "projects", res }))
          : searchAll({ ...base, page: 1, limit: 5 }).then((res): Results => ({ kind: "all", res }));

    run
      .then((res) => {
        if (rid === requestId.current) setState(res);
      })
      .catch((err) => {
        if (rid !== requestId.current) return;
        const message = (err as ApiError).error?.message ?? "search failed";
        setState({ kind: "error", message });
      });
  }, [q, id, scope, page]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const next = new URLSearchParams();
    const name = nameInput.trim();
    const userId = idInput.trim();
    if (name) next.set("q", name);
    if (userId) next.set("id", userId);
    if (scope !== "all") next.set("scope", scope);
    setParams(next);
  }

  function setScope(next: Scope) {
    const p = new URLSearchParams(params);
    if (next === "all") p.delete("scope");
    else p.set("scope", next);
    p.delete("page");
    setParams(p);
  }

  function setPage(next: number) {
    const p = new URLSearchParams(params);
    if (next <= 1) p.delete("page");
    else p.set("page", String(next));
    setParams(p);
  }

  const queryLabel = q && id ? `${q} (ID ${id})` : q || `ID ${id}`;
  const hasQuery = Boolean(q.trim() || id.trim());

  function projectHref(p: ProjectResult): string | null {
    if (isFreelancer) return null;
    return `/projects/${p.id}`;
  }

  return (
    <AppShell>
      <header className="page-hero">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1 className="page-title">Search</h1>
          <p className="page-sub">
            Find people by name and projects by title or request. Matches are case-insensitive substrings.
          </p>
        </div>
      </header>

      <section className="block search-block">
        <form className="search-form" onSubmit={submit} role="search">
          <label className="field search-field">
            Search by name
            <span className="search-input">
              <SearchIcon size={16} />
              <input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                type="search"
                placeholder="e.g. Andrew, landing page"
                maxLength={120}
                autoComplete="off"
              />
            </span>
          </label>
          <label className="field search-id-field">
            Or by ID
            <input
              value={idInput}
              onChange={(e) => setIdInput(e.target.value)}
              type="text"
              inputMode="numeric"
              placeholder="e.g. 12"
              maxLength={12}
              autoComplete="off"
            />
          </label>
          <button className="btn btn-primary" type="submit" disabled={state.kind === "loading"}>
            {state.kind === "loading" ? "Searching…" : "Search"}
          </button>
        </form>
        <p className="field-hint">
          Enter a name, an ID, or both. Users match on name; projects match on title or request text.
        </p>
      </section>

      <div className="filter-bar" role="tablist" aria-label="Search scope">
        {SCOPES.map((s) => (
          <button
            key={s.value}
            className={`filter-chip${scope === s.value ? " is-active" : ""}`}
            type="button"
            role="tab"
            aria-selected={scope === s.value}
            onClick={() => setScope(s.value)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {!hasQuery && (
        <div className="empty-state search-empty">
          <span className="empty-state-icon" aria-hidden="true"><SearchIcon size={20} /></span>
          <h2>Search ScopePay</h2>
          <p>Enter a name or ID above to find users and projects.</p>
        </div>
      )}

      {state.kind === "error" && (
        <p className="alert" role="alert">{state.message}</p>
      )}

      {state.kind === "loading" && (
        <div className="search-loading" aria-busy="true">
          {[0, 1, 2].map((i) => <div className="skeleton" style={{ height: 72 }} key={i} />)}
        </div>
      )}

      {state.kind === "users" && (
        <UsersResults
          res={state.res}
          query={queryLabel}
          page={page}
          onPage={setPage}
        />
      )}

      {state.kind === "projects" && (
        <ProjectsResults
          res={state.res}
          query={queryLabel}
          page={page}
          onPage={setPage}
          projectHref={projectHref}
        />
      )}

      {state.kind === "all" && (
        <>
          <p className="search-summary">
            {state.res.users.pagination.total} {state.res.users.pagination.total === 1 ? "user" : "users"} and{" "}
            {state.res.projects.pagination.total}{" "}
            {state.res.projects.pagination.total === 1 ? "project" : "projects"} for “{queryLabel}”
          </p>

          <section className="search-section">
            <div className="project-toolbar">
              <span className="project-toolbar-label">Users</span>
              {state.res.users.pagination.total > 0 && (
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setScope("users")}>
                  View all users
                </button>
              )}
            </div>
            {state.res.users.data.length === 0 ? (
              <p className="search-none">No users match “{queryLabel}”.</p>
            ) : (
              <ul className="user-list">
                {state.res.users.data.map((u) => (
                  <UserCard key={u.id} user={u} />
                ))}
              </ul>
            )}
          </section>

          <section className="search-section">
            <div className="project-toolbar">
              <span className="project-toolbar-label">Projects</span>
              {state.res.projects.pagination.total > 0 && (
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setScope("projects")}>
                  View all projects
                </button>
              )}
            </div>
            {state.res.projects.data.length === 0 ? (
              <p className="search-none">No projects match “{queryLabel}”.</p>
            ) : (
              <div className="project-grid">
                {state.res.projects.data.map((p) => (
                  <ProjectCard key={p.id} project={p} href={projectHref(p)} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </AppShell>
  );
}

function UserCard({ user }: { user: UserResult }) {
  return (
    <li>
      <Link to={`/users/${user.id}`} className="user-card user-card-link">
        <span className="user-avatar" aria-hidden="true">
          {(user.name || user.email).charAt(0).toUpperCase()}
        </span>
        <div className="user-main">
          <h2 className="user-name">{user.name || user.email}</h2>
          <span className="block-meta">{user.email}</span>
        </div>
        {user.role && <span className="pill pill-role">{user.role}</span>}
      </Link>
    </li>
  );
}

function UsersResults({
  res,
  query,
  page,
  onPage,
}: {
  res: Paginated<UserResult>;
  query: string;
  page: number;
  onPage: (page: number) => void;
}) {
  if (res.data.length === 0) {
    return (
      <div className="empty-state search-empty">
        <span className="empty-state-icon" aria-hidden="true"><UsersIcon size={20} /></span>
        <h2>No users match “{query}”</h2>
        <p>Try a shorter name or a different spelling.</p>
      </div>
    );
  }

  return (
    <>
      <p className="search-summary">
        {res.pagination.total} {res.pagination.total === 1 ? "user" : "users"} for “{query}”
      </p>
      <ul className="user-list">
        {res.data.map((u) => (
          <UserCard key={u.id} user={u} />
        ))}
      </ul>
      <Pagination page={page} totalPages={res.pagination.totalPages} onPageChange={onPage} />
    </>
  );
}

function ProjectCard({ project, href }: { project: ProjectResult; href: string | null }) {
  const body = (
    <>
      <div className="project-card-top">
        <h2>{project.title || project.freelancerName || `Project #${project.id}`}</h2>
        <span className={`pill pill-${statusTone(project.status)}`}>{statusText(project.status)}</span>
      </div>
      {project.freelancerName && (
        <p className="project-card-client">{project.freelancerName}</p>
      )}
      <p className="project-card-snippet">{project.scopeSummary || project.rawRequest}</p>
      <div className="project-card-meta">
        <span>
          Project #{project.id}
          {project.createdAt && ` · ${formatDate(project.createdAt)}`}
        </span>
        {href && (
          <span className="project-card-arrow">
            <ArrowRightIcon size={16} />
          </span>
        )}
      </div>
    </>
  );

  if (!href) {
    return <div className="project-card is-static">{body}</div>;
  }

  return (
    <Link to={href} className="project-card">
      {body}
    </Link>
  );
}

function ProjectsResults({
  res,
  query,
  page,
  onPage,
  projectHref,
}: {
  res: Paginated<ProjectResult>;
  query: string;
  page: number;
  onPage: (page: number) => void;
  projectHref: (p: ProjectResult) => string | null;
}) {
  if (res.data.length === 0) {
    return (
      <div className="empty-state search-empty">
        <span className="empty-state-icon" aria-hidden="true"><FolderIcon size={20} /></span>
        <h2>No projects match “{query}”</h2>
        <p>Try a different keyword, or search by project ID.</p>
      </div>
    );
  }

  return (
    <>
      <p className="search-summary">
        {res.pagination.total} {res.pagination.total === 1 ? "project" : "projects"} for “{query}”
      </p>
      <div className="project-grid">
        {res.data.map((p) => (
          <ProjectCard key={p.id} project={p} href={projectHref(p)} />
        ))}
      </div>
      <Pagination page={page} totalPages={res.pagination.totalPages} onPageChange={onPage} />
    </>
  );
}
