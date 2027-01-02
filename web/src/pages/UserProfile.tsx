import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { type ApiError } from "../api/client";
import { getUserProfile, type UserProfile } from "../api/users";
import AppShell from "../components/AppShell";
import Stars from "../components/Stars";
import { ArrowLeftIcon, FolderIcon, PlusIcon, SendIcon, UsersIcon } from "../components/Icons";
import { useAuth } from "../auth/AuthContext";
import { useChat } from "../context/ChatContext";
import { PresenceDot } from "../components/ConnectionStatus";
import { formatMoney } from "../lib/money";

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function UserProfile() {
  const { id } = useParams();
  const userId = Number(id);
  const { user } = useAuth();
  const { openConversation, presence } = useChat();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [startingChat, setStartingChat] = useState(false);

  useEffect(() => {
    if (!Number.isInteger(userId) || userId <= 0) {
      setError("invalid user id");
      return;
    }
    getUserProfile(userId)
      .then(setProfile)
      .catch((e) => setError((e as ApiError).error?.message ?? "failed to load profile"));
  }, [userId]);

  if (error && !profile) {
    return (
      <AppShell>
        <header className="page-hero">
          <div>
            <Link to="/users" className="back-link">
              <ArrowLeftIcon size={14} />
              Users
            </Link>
            <p className="eyebrow">Profile</p>
            <h1 className="page-title">Profile unavailable</h1>
            <p className="page-sub">{error}</p>
          </div>
        </header>
      </AppShell>
    );
  }

  if (!profile) {
    return (
      <AppShell>
        <div className="profile-hero-skeleton skeleton" style={{ height: 150 }} />
      </AppShell>
    );
  }

  const isFreelancer = profile.role === "freelancer";
  const isOwnProfile = user?.id === profile.id;
  const canInvite = user?.role === "client" && isFreelancer && !isOwnProfile;
  const canMessage = user !== null && user.role !== profile.role && !isOwnProfile;
  const inviteHref = `/projects/new?freelancerName=${encodeURIComponent(profile.name)}&freelancerEmail=${encodeURIComponent(profile.email)}`;

  async function startChat() {
    setChatError(null);
    setStartingChat(true);
    try {
      const conv = await openConversation(profile!.id);
      navigate(`/messages/${conv.id}`);
    } catch (e) {
      setChatError((e as ApiError).error?.message ?? "failed to start chat");
    } finally {
      setStartingChat(false);
    }
  }

  return (
    <AppShell>
      <header className="page-hero profile-hero">
        <div className="profile-identity">
          <span className="profile-avatar" aria-hidden="true">
            {(profile.name || profile.email).charAt(0).toUpperCase()}
            <PresenceDot presence={presence[profile.id]} />
          </span>
          <div>
            <p className="eyebrow">Profile</p>
            <div className="title-row">
              <h1 className="page-title">{profile.name || profile.email}</h1>
              <span className="pill pill-role">{profile.role || "user"}</span>
            </div>
            <p className="page-sub">
              {profile.email}
              {profile.createdAt && ` · Member since ${formatDate(profile.createdAt)}`}
            </p>
          </div>
        </div>
        {(canInvite || canMessage) && (
          <div className="page-actions">
            {canMessage && (
              <button className="btn" type="button" onClick={() => void startChat()} disabled={startingChat}>
                <SendIcon size={15} />
                {startingChat ? "Opening…" : "Message"}
              </button>
            )}
            {canInvite && (
              <Link to={inviteHref} className="btn btn-primary">
                <PlusIcon size={16} />
                Invite to project
              </Link>
            )}
          </div>
        )}
      </header>

      {chatError && <p className="alert" role="alert">{chatError}</p>}

      <div className="stats-row">
        <div className="stat">
          <span className="stat-label">Completed projects</span>
          <span className="stat-value">{profile.stats.completedProjects}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Reviews</span>
          <span className="stat-value">{profile.stats.reviewCount}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Average rating</span>
          <span className="stat-value">
            {profile.stats.reviewCount > 0 ? profile.stats.avgRating.toFixed(1) : "—"}
          </span>
        </div>
      </div>

      <section className="block">
        <div className="block-head">
          <div>
            <h2>{isFreelancer ? "Completed work" : "Completed projects"}</h2>
            <p className="block-sub">
              {isFreelancer
                ? "Projects this freelancer finished for clients on ScopePay."
                : "Projects this client completed with freelancers on ScopePay."}
            </p>
          </div>
        </div>

        {profile.completedProjects.length === 0 ? (
          <div className="empty-state profile-empty">
            <span className="empty-state-icon" aria-hidden="true"><FolderIcon size={20} /></span>
            <h2>No completed projects yet</h2>
            <p>{isFreelancer ? "Finished work will show up here as a portfolio." : "Completed projects will appear here."}</p>
          </div>
        ) : (
          <div className="project-grid">
            {profile.completedProjects.map((p) => (
              <div className="project-card is-static" key={p.id}>
                <div className="project-card-top">
                  <h2>{p.title || `Project #${p.id}`}</h2>
                  <span className="pill pill-complete">Complete</span>
                </div>
                {p.scopeSummary && <p className="project-card-snippet">{p.scopeSummary}</p>}
                <div className="project-card-meta">
                  <span>
                    {p.milestoneCount} {p.milestoneCount === 1 ? "milestone" : "milestones"}
                    {" · "}
                    {formatMoney(p.totalAmountCents, p.currency)}
                    {p.completedAt && ` · ${formatDate(p.completedAt)}`}
                  </span>
                </div>
                {isFreelancer && p.clientName && (
                  <p className="profile-client">Client: {p.clientName}</p>
                )}
                {!isFreelancer && p.freelancerName && (
                  <p className="profile-client">Freelancer: {p.freelancerName}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="block">
        <div className="block-head">
          <div>
            <h2>Reviews</h2>
            <p className="block-sub">
              {isFreelancer
                ? "Feedback from clients after a project was completed."
                : "Feedback from freelancers this client worked with."}
            </p>
          </div>
          {profile.stats.reviewCount > 0 && (
            <div className="profile-rating">
              <Stars value={profile.stats.avgRating} />
              <span>
                {profile.stats.avgRating.toFixed(1)} · {profile.stats.reviewCount}{" "}
                {profile.stats.reviewCount === 1 ? "review" : "reviews"}
              </span>
            </div>
          )}
        </div>

        {profile.reviews.length === 0 ? (
          <div className="empty-state profile-empty">
            <span className="empty-state-icon" aria-hidden="true"><UsersIcon size={20} /></span>
            <h2>No reviews yet</h2>
            <p>Reviews are left by the other side once a project is complete.</p>
          </div>
        ) : (
          <ul className="review-list">
            {profile.reviews.map((r) => (
              <li className="review-card" key={r.id}>
                <div className="review-card-top">
                  <Stars value={r.rating} />
                  <span className="review-date">{formatDate(r.createdAt)}</span>
                </div>
                {r.comment && <p className="review-comment">{r.comment}</p>}
                <p className="review-meta">
                  {r.reviewerName || (r.reviewerRole === "client" ? "Client" : "Freelancer")}
                  <span className="pill pill-role review-role">{r.reviewerRole}</span>
                  {r.projectTitle && ` · ${r.projectTitle}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
