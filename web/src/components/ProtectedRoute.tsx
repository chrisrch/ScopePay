import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <main className="auth-page">
        <div className="auth-card" aria-busy="true">
          <span className="ui-mark" aria-hidden="true">S</span>
          <p className="muted" style={{ marginTop: "1rem" }}>Loading your workspace…</p>
        </div>
      </main>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}
