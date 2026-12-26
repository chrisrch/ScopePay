import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ApiError } from "../api/client";
import { searchUsers, type UserSummary } from "../api/users";
import AppShell from "../components/AppShell";
import { SearchIcon, UsersIcon } from "../components/Icons";
import { useAuth } from "../auth/AuthContext";

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; users: UserSummary[]; query: string }
  | { kind: "error"; message: string };

export default function Users() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const requestId = useRef(0);

  const roleNoun = user?.role === "client" ? "clients" : "freelancers";

  async function runSearch(value: string) {
    const name = value.trim();
    if (!name) {
      setState({ kind: "idle" });
      return;
    }
    const id = ++requestId.current;
    setState({ kind: "loading" });
    try {
      const users = await searchUsers(name);
      if (id !== requestId.current) return;
      setState({ kind: "done", users, query: name });
    } catch (err) {
      if (id !== requestId.current) return;
      const message = (err as ApiError).error?.message ?? "search failed";
      setState({ kind: "error", message });
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void runSearch(query);
  }

  // Reset stale results when the signed-in user changes.
  useEffect(() => {
    requestId.current += 1;
    setQuery("");
    setState({ kind: "idle" });
  }, [user?.id]);

  return (
    <AppShell>
      <header className="page-hero">
        <div>
          <p className="eyebrow">Directory</p>
          <h1 className="page-title">Users</h1>
          <p className="page-sub">
            Search for people by name. Results are limited to accounts with the same role as you.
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
          Matches the full name exactly (case-insensitive, trimmed).
        </p>
      </section>

      {state.kind === "idle" && (
        <div className="empty-state users-empty">
          <span className="empty-state-icon" aria-hidden="true"><UsersIcon size={20} /></span>
          <h2>Search for {roleNoun}</h2>
          <p>Enter a name above to find users available to you.</p>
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
          <p>Check the spelling — searches match the full name exactly.</p>
        </div>
      )}

      {state.kind === "done" && state.users.length > 0 && (
        <>
          <p className="users-count">
            {state.users.length} {state.users.length === 1 ? "match" : "matches"} for “{state.query}”
          </p>
          <ul className="user-list">
            {state.users.map((u, i) => (
              <li className="user-card" key={`${u.freelancerName}-${u.id ?? i}`}>
                <span className="user-avatar" aria-hidden="true">
                  {u.freelancerName.charAt(0).toUpperCase()}
                </span>
                <div className="user-main">
                  <h2 className="user-name">{u.freelancerName}</h2>
                  {u.id != null && <span className="block-meta">User #{u.id}</span>}
                </div>
                <span className="pill pill-role">{u.role || roleNoun}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </AppShell>
  );
}
