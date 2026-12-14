import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { register } from "../api/auth";
import type { ApiError } from "../api/client";

export default function Register() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"client" | "freelancer">("freelancer");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(email, name, role, password);
      await login(email, password);
      navigate("/projects");
    } catch (err) {
      const apiErr = (err as ApiError).error;
      const fieldError = apiErr?.fields ? Object.values(apiErr.fields)[0] : undefined;
      setError(fieldError ?? apiErr?.message ?? "registration failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link to="/" className="auth-brand">
          <span className="ui-mark">S</span>
          ScopePay
        </Link>

        <h1 className="auth-title">Create account</h1>
        <p className="auth-sub">Turn client requests into scoped, milestone-based proposals.</p>

        <form onSubmit={submit} className="auth-form">
          <label className="field">
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="name"
              maxLength={120}
              placeholder="Your name"
            />
          </label>

          <label className="field">
            Email
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              required
              autoComplete="email"
              placeholder="you@studio.com"
            />
          </label>

          <label className="field">
            Password
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              required
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              placeholder="At least 8 characters"
            />
          </label>

          <div className="role-selector">
            <button
              type="button"
              className={role === "client" ? "active" : ""}
              onClick={() => setRole("client")}
            >
              Client
            </button>

            <button
              type="button"
              className={role === "freelancer" ? "active" : ""}
              onClick={() => setRole("freelancer")}
            >
              Freelancer
            </button>
          </div>

          {error && <p className="form-error">{error}</p>}

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? "Creating…" : "Create account"}
          </button>
        </form>

        <p className="auth-foot">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </main>
  );
}
