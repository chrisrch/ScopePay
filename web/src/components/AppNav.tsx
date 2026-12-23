import type { ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

type AppNavProps = {
  /** Extra controls rendered between the nav links and the account menu. */
  children?: ReactNode;
};

function navLinkClass({ isActive }: { isActive: boolean }) {
  return isActive ? "ui-nav-link is-active" : "ui-nav-link";
}

/** Shared top bar for the signed-in app pages. */
export default function AppNav({ children }: AppNavProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="ui-topbar">
      <Link to="/projects" className="ui-brand">
        <span className="ui-mark" aria-hidden="true">S</span>
        <span className="ui-brand-text">ScopePay</span>
      </Link>

      <nav className="ui-nav" aria-label="Main">
        <NavLink to="/projects" className={navLinkClass}>Projects</NavLink>
        <NavLink to="/deliverables" className={navLinkClass}>Deliverables</NavLink>
        {children}
      </nav>

      <div className="ui-user">
        {user && (
          <>
            <span className="ui-avatar" aria-hidden="true">
              {(user.name || user.email).charAt(0).toUpperCase()}
            </span>
            <span className="ui-user-email" title={user.email}>{user.email}</span>
          </>
        )}
        <button
          className="btn btn-ghost btn-sm"
          type="button"
          onClick={() => {
            logout();
            navigate("/login");
          }}
        >
          Log out
        </button>
      </div>
    </div>
  );
}
