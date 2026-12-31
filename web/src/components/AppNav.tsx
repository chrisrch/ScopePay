import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useChat } from "../context/ChatContext";
import { FolderIcon, InboxIcon, LogOutIcon, SearchIcon } from "./Icons";

function navLinkClass({ isActive }: { isActive: boolean }) {
  return isActive ? "ui-nav-link is-active" : "ui-nav-link";
}

/** Sidebar navigation for the signed-in workspace. */
export default function AppNav() {
  const { user, logout } = useAuth();
  const { unreadTotal, connected } = useChat();
  const navigate = useNavigate();

  const roleLabel =
    user?.role === "client" ? "Client" : user?.role === "freelancer" ? "Freelancer" : user?.role ?? "";

  return (
    <aside className="app-sidebar">
      <Link to="/projects" className="ui-brand app-brand">
        <span className="ui-mark" aria-hidden="true">S</span>
        <span className="ui-brand-text">ScopePay</span>
      </Link>

      <nav className="app-nav" aria-label="Main">
        <span className="app-nav-label">Workspace</span>
        <NavLink to="/projects" className={navLinkClass}>
          <FolderIcon size={17} />
          Projects
        </NavLink>
        <NavLink to="/deliverables" className={navLinkClass}>
          <InboxIcon size={17} />
          Deliverables
        </NavLink>
        <NavLink to="/messages" className={navLinkClass}>
          <InboxIcon size={17} />
          Messages
          {unreadTotal > 0 && (
            <span className="nav-badge" aria-label={`${unreadTotal} unread`}>
              {unreadTotal > 99 ? "99+" : unreadTotal}
            </span>
          )}
        </NavLink>
        <NavLink to="/search" className={navLinkClass}>
          <SearchIcon size={17} />
          Search
        </NavLink>
      </nav>

      <div className="app-sidebar-foot">
        {user && (
          <span
            className={`chat-presence${connected ? " is-online" : ""}`}
            title={connected ? "Chat connected" : "Chat offline"}
          >
            <span className="chat-presence-dot" aria-hidden="true" />
            {connected ? "Chat online" : "Chat offline"}
          </span>
        )}
        {user && (
          <Link to={`/users/${user.id}`} className="app-user app-user-link">
            <span className="ui-avatar" aria-hidden="true">
              {(user.name || user.email).charAt(0).toUpperCase()}
            </span>
            <div className="app-user-info">
              <span className="app-user-name" title={user.name || user.email}>
                {user.name || user.email}
              </span>
              <span className="app-user-email" title={user.email}>{user.email}</span>
            </div>
            {roleLabel && <span className="app-user-role">{roleLabel}</span>}
          </Link>
        )}
        <button
          className="btn btn-ghost btn-sm app-logout"
          type="button"
          aria-label="Log out"
          title="Log out"
          onClick={() => {
            logout();
            navigate("/login");
          }}
        >
          <LogOutIcon size={16} />
          <span>Log out</span>
        </button>
      </div>
    </aside>
  );
}
