import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { register } from "../api/auth";
import type { ApiError } from "../api/client";
import AuthLayout from "../components/AuthLayout";
import { EyeIcon, EyeOffIcon } from "../components/Icons";

export default function Register() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
    <AuthLayout
      title="Create account"
      subtitle="Turn client requests into scoped, milestone-based proposals."
      footer={<>Already registered? <Link to="/login">Sign in</Link></>}
    >
      <form onSubmit={submit} className="auth-form">
        <div className="field">
          <span id="role-label">I am a</span>
          <div className="role-selector" role="radiogroup" aria-labelledby="role-label">
            <button
              type="button"
              role="radio"
              aria-checked={role === "client"}
              className={`role-option${role === "client" ? " active" : ""}`}
              onClick={() => setRole("client")}
            >
              <strong>Client</strong>
              <span>I'm hiring and need work done</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={role === "freelancer"}
              className={`role-option${role === "freelancer" ? " active" : ""}`}
              onClick={() => setRole("freelancer")}
            >
              <strong>Freelancer</strong>
              <span>I'm delivering and sending proposals</span>
            </button>
          </div>
        </div>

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
          <span className="password-field">
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              placeholder="At least 8 characters"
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
          {submitting ? "Creating…" : "Create account"}
        </button>
      </form>
    </AuthLayout>
  );
}
