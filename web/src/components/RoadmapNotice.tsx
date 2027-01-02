import { useEffect, useRef, useState } from "react";
import { CheckCircleIcon, XIcon } from "./Icons";

const SESSION_KEY = "scopepay_roadmap_seen";

const AVAILABLE = [
  "Accounts with client and freelancer roles",
  "Projects, milestones, and share-link approvals",
  "Deliverable submission and review",
  "Search for users and projects",
  "Profiles with completed work and reviews from both sides",
  "Live chat between clients and freelancers",
  "Online status you can show or hide",
];

const UPCOMING = [
  "Job board: clients post requests, freelancers search jobs",
  "Payment API integration",
];

function wasSeenThisSession(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    // Storage unavailable; the box will simply show again next load.
  }
}

/** First-visit notice shown once per browser session. */
export default function RoadmapNotice() {
  const [open, setOpen] = useState(() => !wasSeenThisSession());
  const dialogRef = useRef<HTMLDivElement>(null);

  function close() {
    markSeen();
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="roadmap-backdrop" onClick={close}>
      <div
        className="roadmap-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="roadmap-title"
        tabIndex={-1}
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="roadmap-close"
          type="button"
          aria-label="Close"
          onClick={close}
        >
          <XIcon size={16} />
        </button>

        <p className="roadmap-eyebrow">Work in progress</p>
        <h2 id="roadmap-title" className="roadmap-title">
          ScopePay is still being built
        </h2>
        <p className="roadmap-sub">
          This is an early preview. Here is what you can use today and what is still to do.
        </p>

        <div className="roadmap-group">
          <h3 className="roadmap-group-title">Available now</h3>
          <ul className="roadmap-list">
            {AVAILABLE.map((item) => (
              <li className="roadmap-item is-done" key={item}>
                <span className="roadmap-mark" aria-hidden="true">
                  <CheckCircleIcon size={16} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="roadmap-group">
          <h3 className="roadmap-group-title">To do</h3>
          <ul className="roadmap-list">
            {UPCOMING.map((item) => (
              <li className="roadmap-item is-todo" key={item}>
                <span className="roadmap-mark" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="roadmap-actions">
          <button className="btn btn-primary" type="button" onClick={close}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
