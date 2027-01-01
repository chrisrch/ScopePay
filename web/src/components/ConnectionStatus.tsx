import type { ConnState, PresenceState } from "../context/ChatContext";

/** Connection badge for the current user's chat socket. */
export function ConnectionBadge({ state }: { state: ConnState }) {
  const label =
    state === "connected" ? "Live" : state === "reconnecting" ? "Reconnecting" : "Offline";
  return (
    <span className={`conn-badge conn-${state}`} title={`Chat: ${label}`}>
      <span className="conn-dot" aria-hidden="true" />
      {label}
    </span>
  );
}

/** Compact online/offline/hidden indicator for another user. */
export function PresenceDot({
  presence,
  showPresence,
  online,
}: {
  presence?: PresenceState;
  showPresence?: boolean;
  online?: boolean;
}) {
  const visible = presence ? presence.visible : showPresence !== false;
  const isOnline = presence ? presence.online : Boolean(online);

  if (!visible) {
    return (
      <span className="presence-dot is-hidden" title="Status hidden" aria-label="Status hidden" />
    );
  }
  return (
    <span
      className={`presence-dot ${isOnline ? "is-online" : "is-offline"}`}
      title={isOnline ? "Online" : "Offline"}
      aria-label={isOnline ? "Online" : "Offline"}
    />
  );
}

/** Text label for a user's presence (thread header / profile). */
export function PresenceLabel({
  presence,
  showPresence,
  online,
}: {
  presence?: PresenceState;
  showPresence?: boolean;
  online?: boolean;
}) {
  const visible = presence ? presence.visible : showPresence !== false;
  const isOnline = presence ? presence.online : Boolean(online);

  if (!visible) return null;
  return (
    <span className={`presence-label ${isOnline ? "is-online" : "is-offline"}`}>
      <span className="presence-dot" aria-hidden="true" />
      {isOnline ? "Online" : "Offline"}
    </span>
  );
}
