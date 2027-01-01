import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import type { ApiError } from "../api/client";
import AuthLayout from "../components/AuthLayout";
import { EyeIcon, EyeOffIcon, UsersIcon } from "../components/Icons";

const DEMO_PASSWORD = "demo1234";

const DEMO_ACCOUNTS = [
  {
    label: "Demo client",
    hint: "Alex Morgan · hiring",
    email: "client@demo.scopepay.app",
  },
  {
    label: "Demo freelancer",
    hint: "Jordan Lee · delivering",
    email: "freelancer@demo.scopepay.app",
  },
];

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/projects";
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as ApiError).error?.message ?? "login failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function loginAsDemo(demoEmail: string) {
    setError(null);
    setSubmitting(true);
    try {
      await login(demoEmail, DEMO_PASSWORD);
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as ApiError).error?.message ?? "demo login failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Welcome back. Pick up where your projects left off."
      footer={<>No account? <Link to="/register">Create one</Link></>}
    >
      <div className="demo-login">
        <p className="demo-login-title">
          <UsersIcon size={15} />
          Try it without signing up
        </p>
        <div className="demo-login-grid">
          {DEMO_ACCOUNTS.map((acct) => (
            <button
              key={acct.email}
              type="button"
              className="demo-account"
              disabled={submitting}
              onClick={() => void loginAsDemo(acct.email)}
            >
              <strong>{acct.label}</strong>
              <span>{acct.hint}</span>
            </button>
          ))}
        </div>
        <p className="demo-login-hint">
          One click signs in with pre-filled demo projects, milestones and reviews.
        </p>
      </div>

      <div className="auth-or" aria-hidden="true">
        <span>or sign in with email</span>
      </div>

      <form onSubmit={submit} className="auth-form">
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
          <span className="password-field">
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="••••••••"
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              title={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
            </button>
          </span>
        </label>

        {error && <p className="form-error" role="alert">{error}</p>}

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </AuthLayout>
  );
}
