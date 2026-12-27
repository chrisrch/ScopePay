import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CheckIcon } from "./Icons";

type AuthLayoutProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
};

/** Split-screen frame shared by the sign-in and registration screens. */
export default function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <main className="auth-page">
      <aside className="auth-aside">
        <Link to="/" className="auth-brand auth-brand-light">
          <span className="ui-mark" aria-hidden="true">S</span>
          ScopePay
        </Link>

        <div className="auth-aside-copy">
          <h2>Agreements that keep projects moving.</h2>
          <ul className="auth-points">
            <li>
              <span className="auth-point-icon" aria-hidden="true"><CheckIcon size={13} /></span>
              Turn a client brief into scoped, payable milestones.
            </li>
            <li>
              <span className="auth-point-icon" aria-hidden="true"><CheckIcon size={13} /></span>
              Share one link for approval and change requests.
            </li>
            <li>
              <span className="auth-point-icon" aria-hidden="true"><CheckIcon size={13} /></span>
              Review deliverables and close milestones with confidence.
            </li>
          </ul>
        </div>

        <p className="auth-aside-foot">
          Payments are processed through the payment API directly to the freelancer. ScopePay does
          not hold or escrow funds.
        </p>
      </aside>

      <div className="auth-main">
        <div className="auth-card">
          <Link to="/" className="auth-brand auth-brand-mobile">
            <span className="ui-mark" aria-hidden="true">S</span>
            ScopePay
          </Link>

          <h1 className="auth-title">{title}</h1>
          <p className="auth-sub">{subtitle}</p>

          {children}

          <p className="auth-foot">{footer}</p>
        </div>
      </div>
    </main>
  );
}
