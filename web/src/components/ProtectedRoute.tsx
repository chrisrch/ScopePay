import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="app-frame" aria-busy="true">
        <aside className="app-sidebar" aria-hidden="true">
          <span className="ui-brand app-brand">
            <span className="ui-mark">S</span>
            <span className="ui-brand-text">ScopePay</span>
          </span>
        </aside>
        <div className="app-content">
          <div className="skeleton" style={{ height: 36, width: 180, marginBottom: 12 }} />
          <div className="skeleton" style={{ height: 16, width: "min(420px, 70%)" }} />
          <div className="stats-row" style={{ marginTop: 28 }}>
            {[0, 1, 2, 3].map((i) => (
              <div className="skeleton" style={{ height: 78 }} key={i} />
            ))}
          </div>
          <div className="project-grid">
            {[0, 1, 2, 3].map((i) => (
              <div className="skeleton skeleton-card" key={i} />
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}
