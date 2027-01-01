import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { type ApiError } from "../api/client";
import { type ChatEvent, type ChatMessage, type Conversation } from "../api/chat";
import { useAuth } from "../auth/AuthContext";
import { useChat, fetchMessages } from "../context/ChatContext";
import AppShell from "../components/AppShell";
import { PresenceDot, PresenceLabel } from "../components/ConnectionStatus";
import { ArrowLeftIcon, InboxIcon, SendIcon } from "../components/Icons";

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function formatDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  if (sameDay) return "Today";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

function snippet(c: Conversation): string {
  if (!c.lastMessage) return "No messages yet";
  return c.lastMessage.body;
}

export default function Messages() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    conversations,
    connState,
    presence,
    setActiveConversationId,
    markRead,
    subscribe,
    refreshConversations,
  } = useChat();

  const activeId = conversationId ? Number(conversationId) : null;
  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  );

  useEffect(() => {
    if (!Number.isInteger(activeId) || activeId === null) {
      setActiveConversationId(null);
      return;
    }
    setActiveConversationId(activeId);
    return () => setActiveConversationId(null);
  }, [activeId, setActiveConversationId]);

  return (
    <AppShell>
      <header className="page-hero messages-hero">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1 className="page-title">Messages</h1>
          <p className="page-sub">
            Chat directly with clients and freelancers you've met on ScopePay.
          </p>
        </div>
      </header>

      {connState !== "connected" && (
        <p className="alert chat-offline-note" role="status">
          {connState === "reconnecting"
            ? "You're offline — trying to reconnect. New messages will appear once you're back online."
            : "You're offline. Messages are unavailable until the connection is restored."}
        </p>
      )}

      {conversations.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state-icon" aria-hidden="true"><InboxIcon size={20} /></span>
          <h2>No conversations yet</h2>
          <p>Open a freelancer or client profile and click “Message” to start a chat.</p>
        </div>
      ) : (
        <div className={`chat-layout${activeConv ? " has-thread" : ""}`}>
          <aside className="chat-inbox" aria-label="Conversations">
            <ul className="chat-conv-list">
              {conversations.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/messages/${c.id}`}
                    className={`chat-conv${c.id === activeId ? " is-active" : ""}${c.unread > 0 ? " is-unread" : ""}`}
                  >
                    <span className="user-avatar chat-conv-avatar" aria-hidden="true">
                      {(c.otherUser.name || c.otherUser.email).charAt(0).toUpperCase()}
                      <PresenceDot
                        presence={presence[c.otherUser.id]}
                        showPresence={c.otherUser.showPresence}
                        online={c.otherUser.online}
                      />
                    </span>
                    <span className="chat-conv-main">
                      <span className="chat-conv-top">
                        <span className="chat-conv-name">{c.otherUser.name || c.otherUser.email}</span>
                        {c.lastMessage && (
                          <span className="chat-conv-time">{formatTime(c.lastMessage.createdAt)}</span>
                        )}
                      </span>
                      <span className="chat-conv-bottom">
                        <span className="chat-conv-snippet">{snippet(c)}</span>
                        {c.unread > 0 && (
                          <span className="chat-conv-badge">
                            {c.unread > 99 ? "99+" : c.unread}
                          </span>
                        )}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </aside>

          <section className="chat-thread" aria-label="Conversation">
            {activeConv ? (
              <Thread
                key={activeConv.id}
                conversation={activeConv}
                currentUserId={user?.id ?? 0}
                presence={presence[activeConv.otherUser.id]}
                onRead={() => void markRead(activeConv.id)}
                subscribe={subscribe}
                refreshConversations={refreshConversations}
                onBack={() => navigate("/messages")}
              />
            ) : activeId ? (
              <div className="chat-thread-empty">
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => navigate("/messages")}>
                  <ArrowLeftIcon size={14} />
                  All conversations
                </button>
                <p className="alert" role="alert">
                  Conversation not found, or you don't have access to it.
                </p>
              </div>
            ) : (
              <div className="chat-thread-placeholder">
                <span className="empty-state-icon" aria-hidden="true"><InboxIcon size={20} /></span>
                <h2>Pick a conversation</h2>
                <p>Select a chat on the left to see its messages.</p>
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}

function Thread({
  conversation,
  currentUserId,
  presence,
  onRead,
  subscribe,
  refreshConversations,
  onBack,
}: {
  conversation: Conversation;
  currentUserId: number;
  presence?: { online: boolean; visible: boolean };
  onRead: () => void;
  subscribe: (listener: (event: ChatEvent) => void) => () => void;
  refreshConversations: () => Promise<void>;
  onBack: () => void;
}) {
  const { sendMessage } = useChat();
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastIdRef = useRef(0);

  // Auto-grow the composer up to the CSS max-height.
  const resizeComposer = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, []);

  useEffect(() => {
    resizeComposer();
  }, [body, resizeComposer]);

  const scrollToBottom = useCallback((smooth: boolean) => {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "end" });
  }, []);

  // Initial history load.
  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const page = await fetchMessages(conversation.id);
        if (!live) return;
        const ordered = [...page].sort((a, b) => a.id - b.id);
        setMessages(ordered);
        lastIdRef.current = ordered.length ? ordered[ordered.length - 1].id : 0;
        setHasMore(page.length >= 30);
        window.requestAnimationFrame(() => scrollToBottom(false));
      } catch (e) {
        if (live) setError((e as ApiError).error?.message ?? "failed to load messages");
      }
    };
    void load();
    return () => {
      live = false;
    };
  }, [conversation.id, scrollToBottom]);

  // Live events for this conversation.
  useEffect(() => {
    return subscribe((event) => {
      if (event.type === "message" && event.message.conversationId === conversation.id) {
        setMessages((prev) => {
          const list = prev ?? [];
          if (list.some((m) => m.id === event.message.id)) return list;
          // Drop matching optimistic bubble, if any.
          const next = list.filter(
            (m) => !(m.id < 0 && m.senderId === event.message.senderId && m.body === event.message.body),
          );
          return [...next, event.message];
        });
        window.requestAnimationFrame(() => scrollToBottom(true));
        if (event.message.senderId !== currentUserId) {
          onRead();
        }
      }
      if (
        event.type === "read" &&
        event.conversationId === conversation.id &&
        event.readerId !== currentUserId
      ) {
        setMessages((prev) => {
          if (!prev) return prev;
          return prev.map((m) =>
            m.senderId === currentUserId && !m.readAt
              ? { ...m, readAt: event.readAt }
              : m,
          );
        });
      }
    });
  }, [conversation.id, currentUserId, onRead, scrollToBottom, subscribe]);

  // Mark existing incoming messages as read when opening the thread.
  useEffect(() => {
    if (messages && messages.some((m) => m.senderId !== currentUserId && !m.readAt)) {
      onRead();
    }
    // Only on first load / changed read state from server.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages === null]);

  async function loadOlder() {
    if (!messages || messages.length === 0 || loadingOlder) return;
    setLoadingOlder(true);
    const container = listRef.current;
    const prevHeight = container?.scrollHeight ?? 0;
    try {
      const page = await fetchMessages(conversation.id, messages[0].id);
      const ordered = [...page].sort((a, b) => a.id - b.id);
      setHasMore(page.length >= 30);
      setMessages((prev) => {
        const merged = [...ordered, ...(prev ?? [])];
        const seen = new Set<number>();
        return merged.filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
      });
      window.requestAnimationFrame(() => {
        if (container) {
          container.scrollTop = container.scrollHeight - prevHeight;
        }
      });
    } catch (e) {
      setError((e as ApiError).error?.message ?? "failed to load older messages");
    } finally {
      setLoadingOlder(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text || sending) return;

    const optimistic: ChatMessage = {
      id: -Date.now(),
      conversationId: conversation.id,
      senderId: currentUserId,
      body: text,
      createdAt: new Date().toISOString(),
    };

    setBody("");
    setSending(true);
    setError(null);
    setMessages((prev) => [...(prev ?? []), optimistic]);
    window.requestAnimationFrame(() => scrollToBottom(true));

    try {
      const saved = await sendMessage(conversation.id, text);
      setMessages((prev) => {
        const list = (prev ?? []).filter((m) => m.id !== optimistic.id);
        if (list.some((m) => m.id === saved.id)) return list;
        return [...list, saved];
      });
      lastIdRef.current = Math.max(lastIdRef.current, saved.id);
    } catch (err) {
      const apiErr = (err as ApiError).error;
      setError(Object.values(apiErr?.fields ?? {})[0] ?? apiErr?.message ?? "failed to send message");
      setMessages((prev) => (prev ?? []).filter((m) => m.id !== optimistic.id));
      setBody(text);
      void refreshConversations();
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <div className="chat-thread-head">
        <button className="btn btn-ghost btn-sm chat-back" type="button" onClick={onBack}>
          <ArrowLeftIcon size={14} />
          Back
        </button>
        <Link to={`/users/${conversation.otherUser.id}`} className="chat-thread-user">
          <span className="user-avatar" aria-hidden="true">
            {(conversation.otherUser.name || conversation.otherUser.email).charAt(0).toUpperCase()}
            <PresenceDot
              presence={presence}
              showPresence={conversation.otherUser.showPresence}
              online={conversation.otherUser.online}
            />
          </span>
          <span>
            <strong>{conversation.otherUser.name || conversation.otherUser.email}</strong>
            <span className="chat-thread-sub">
              <PresenceLabel
                presence={presence}
                showPresence={conversation.otherUser.showPresence}
                online={conversation.otherUser.online}
              />
              <span className="block-meta">{conversation.otherUser.role}</span>
            </span>
          </span>
        </Link>
      </div>

      <div className="chat-messages" ref={listRef} aria-live="polite">
        {messages === null && (
          <div className="chat-loading" aria-busy="true">
            {[0, 1, 2].map((i) => <div className="skeleton" style={{ height: 42, width: "60%" }} key={i} />)}
          </div>
        )}

        {messages !== null && messages.length === 0 && (
          <div className="chat-thread-placeholder">
            <h2>No messages yet</h2>
            <p>Say hello to {conversation.otherUser.name || "them"}.</p>
          </div>
        )}

        {messages !== null && messages.length > 0 && hasMore && (
          <div className="chat-older">
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => void loadOlder()} disabled={loadingOlder}>
              {loadingOlder ? "Loading…" : "Load older messages"}
            </button>
          </div>
        )}

        {messages !== null && messages.length > 0 && (
          <MessageGroups messages={messages} currentUserId={currentUserId} />
        )}

        <div ref={bottomRef} />
      </div>

      {error && <p className="alert chat-alert" role="alert">{error}</p>}

      <form className="chat-composer" onSubmit={submit}>
        <textarea
          ref={inputRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          rows={1}
          maxLength={2000}
          placeholder="Write a message…"
          aria-label="Message"
        />
        <button className="btn btn-primary" type="submit" disabled={sending || !body.trim()}>
          <SendIcon size={15} />
          <span className="btn-label">Send</span>
        </button>
      </form>
    </>
  );
}

function MessageGroups({ messages, currentUserId }: { messages: ChatMessage[]; currentUserId: number }) {
  let lastDay = "";
  const items: ReactNode[] = [];

  messages.forEach((m) => {
    const day = formatDay(m.createdAt);
    if (day !== lastDay) {
      lastDay = day;
      items.push(
        <div className="chat-day" key={`day-${day}-${m.id}`}>
          <span>{day}</span>
        </div>,
      );
    }
    const mine = m.senderId === currentUserId;
    items.push(
      <div className={`chat-bubble-row${mine ? " is-mine" : ""}`} key={m.id}>
        <div className={`chat-bubble${m.id < 0 ? " is-pending" : ""}`}>
          <p>{m.body}</p>
          <span className="chat-bubble-meta">
            {formatTime(m.createdAt)}
            {mine && m.id > 0 && (m.readAt ? " · Seen" : " · Sent")}
          </span>
        </div>
      </div>,
    );
  });

  return <>{items}</>;
}
