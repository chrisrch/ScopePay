import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { type ApiError } from "../api/client";
import { searchUsers, type UserSummary } from "../api/users";
import type { Pagination as PaginationMeta } from "../api/search";
import AppShell from "../components/AppShell";
import Pagination from "../components/Pagination";
import { SearchIcon, UsersIcon } from "../components/Icons";
import { useAuth } from "../auth/AuthContext";

const PAGE_SIZE = 10;

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; users: UserSummary[]; pagination: PaginationMeta; query: string }
  | { kind: "error"; message: string };

export default function Users() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [page, setPage] = useState(1);
  const [state, setState] = useState<State>({ kind: "idle" });
  const requestId = useRef(0);

  async function runSearch(name: string, nextPage: number) {
    const trimmed = name.trim();
    if (!trimmed) {
      setState({ kind: "idle" });
      return;
    }
    const id = ++requestId.current;
    setState({ kind: "loading" });
    try {
      const res = await searchUsers({ name: trimmed, page: nextPage, limit: PAGE_SIZE });
      if (id !== requestId.current) return;
      setState({ kind: "done", users: res.data, pagination: res.pagination, query: trimmed });
    } catch (err) {
      if (id !== requestId.current) return;
      const message = (err as ApiError).error?.message ?? "search failed";
      setState({ kind: "error", message });
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const name = query.trim();
    setSubmitted(name);
    setPage(1);
    void runSearch(name, 1);
  }

  function changePage(nextPage: number) {
    setPage(nextPage);
    void runSearch(submitted, nextPage);
  }

  // Reset stale results when the signed-in user changes.
  useEffect(() => {
    requestId.current += 1;
    setQuery("");
    setSubmitted("");
    setPage(1);
    setState({ kind: "idle" });
  }, [user?.id]);

  return (
    <AppShell>
      <header className="page-hero">
        <div>
          <p className="eyebrow">Directory</p>
          <h1 className="page-title">Users</h1>
          <p className="page-sub">
            Search for people by name. Matches are case-insensitive substrings across all accounts.
          </p>
        </div>
      </header>

      <section className="block users-search-block">
        <form className="users-search" onSubmit={submit} role="search">
          <label className="field users-search-field">
            Search by name
            <span className="users-search-input">
              <SearchIcon size={16} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                type="search"
                placeholder="e.g. Andrew"
                maxLength={120}
                autoComplete="off"
              />
            </span>
          </label>
          <button className="btn btn-primary" type="submit" disabled={state.kind === "loading"}>
            {state.kind === "loading" ? "Searching…" : "Search"}
          </button>
        </form>
        <p className="field-hint">
          Matches any part of the name (case-insensitive, trimmed). Results are paginated.
        </p>
      </section>

      {state.kind === "idle" && (
        <div className="empty-state users-empty">
          <span className="empty-state-icon" aria-hidden="true"><UsersIcon size={20} /></span>
          <h2>Search for users</h2>
          <p>Enter a name above to find matching accounts.</p>
        </div>
      )}

      {state.kind === "loading" && (
        <ul className="user-list" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <li key={i}>
              <div className="skeleton" style={{ height: 72 }} />
            </li>
          ))}
        </ul>
      )}

      {state.kind === "error" && (
        <p className="alert" role="alert">{state.message}</p>
      )}

      {state.kind === "done" && state.users.length === 0 && (
        <div className="empty-state users-empty">
          <span className="empty-state-icon" aria-hidden="true"><UsersIcon size={20} /></span>
          <h2>No matches for “{state.query}”</h2>
          <p>Try a shorter name or a different spelling.</p>
        </div>
      )}

      {state.kind === "done" && state.users.length > 0 && (
        <>
          <p className="users-count">
            {state.pagination.total} {state.pagination.total === 1 ? "match" : "matches"} for “{state.query}”
          </p>
          <ul className="user-list">
            {state.users.map((u) => (
              <li key={u.id}>
                <Link to={`/users/${u.id}`} className="user-card user-card-link">
                  <span className="user-avatar" aria-hidden="true">
                    {(u.name || u.email).charAt(0).toUpperCase()}
                  </span>
                  <div className="user-main">
                    <h2 className="user-name">{u.name || u.email}</h2>
                    <span className="block-meta">{u.email}</span>
                  </div>
                  <span className="pill pill-role">{u.role || "user"}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination page={page} totalPages={state.pagination.totalPages} onPageChange={changePage} />
        </>
      )}
    </AppShell>
  );
}
