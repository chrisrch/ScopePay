import { request, requestVoid, BASE_URL } from "./client";
import { authHeaders, getToken } from "./auth";

export type ChatMessage = {
  id: number;
  conversationId: number;
  senderId: number;
  body: string;
  readAt?: string;
  createdAt: string;
};

export type OtherUser = {
  id: number;
  email: string;
  name: string;
  role: string;
  showPresence: boolean;
  online: boolean;
};

export type Conversation = {
  id: number;
  clientId: number;
  freelancerId: number;
  otherUser: OtherUser;
  unread: number;
  lastMessage: ChatMessage | null;
  updatedAt: string;
};

export type ChatEvent =
  | { type: "message"; message: ChatMessage }
  | { type: "read"; conversationId: number; readerId: number; readAt: string }
  | { type: "presence"; userId: number; online: boolean; visible: boolean };

export type PresenceEntry = {
  userId: number;
  online: boolean;
  visible: boolean;
};

export type PresenceSnapshot = {
  presence: PresenceEntry[];
  showPresence: boolean;
};

export function getPresence(): Promise<PresenceSnapshot> {
  return request<PresenceSnapshot>("/chat/presence", { method: "GET", headers: authHeaders() });
}

export function updatePresence(showPresence: boolean): Promise<{ showPresence: boolean }> {
  return request<{ showPresence: boolean }>("/chat/presence", {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify({ showPresence }),
  });
}

export function listConversations(): Promise<Conversation[]> {
  return request<Conversation[]>("/conversations", { method: "GET", headers: authHeaders() });
}

export function openConversation(userId: number): Promise<Conversation> {
  return request<Conversation>("/conversations", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ userId }),
  });
}

export function listMessages(convId: number, before?: number, limit = 30): Promise<ChatMessage[]> {
  const q = new URLSearchParams();
  if (before) q.set("before", String(before));
  q.set("limit", String(limit));
  return request<ChatMessage[]>(`/conversations/${convId}/messages?${q}`, {
    method: "GET",
    headers: authHeaders(),
  });
}

export function sendMessage(convId: number, body: string): Promise<ChatMessage> {
  return request<ChatMessage>(`/conversations/${convId}/messages`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ body }),
  });
}

export function markRead(convId: number): Promise<void> {
  return requestVoid(`/conversations/${convId}/read`, {
    method: "POST",
    headers: authHeaders(),
  });
}

export function getUnreadTotal(): Promise<{ unread: number }> {
  return request<{ unread: number }>("/chat/unread", { method: "GET", headers: authHeaders() });
}

export function getWsTicket(): Promise<{ ticket: string; expiresAt: string }> {
  return request<{ ticket: string; expiresAt: string }>("/chat/ws-ticket", {
    method: "POST",
    headers: authHeaders(),
  });
}

function wsUrl(ticket: string): string {
  const base = BASE_URL.startsWith("http")
    ? BASE_URL
    : `${window.location.origin}${BASE_URL}`;
  const url = new URL(base);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = `${url.pathname.replace(/\/$/, "")}/chat/ws`;
  url.search = new URLSearchParams({ ticket }).toString();
  return url.toString();
}

/**
 * Chat WebSocket with automatic reconnection. Each (re)connect asks the API
 * for a fresh single-use ticket.
 */
export class ChatSocket {
  private ws: WebSocket | null = null;
  private closed = false;
  private retry = 0;
  private timer: number | null = null;
  private onEvent: (event: ChatEvent) => void;
  private onStatus: (connected: boolean, reconnecting: boolean) => void;

  constructor(
    onEvent: (event: ChatEvent) => void,
    onStatus: (connected: boolean, reconnecting: boolean) => void,
  ) {
    this.onEvent = onEvent;
    this.onStatus = onStatus;
  }

  connect() {
    this.closed = false;
    void this.open();
  }

  private async open() {
    if (this.closed || !getToken()) return;
    try {
      const { ticket } = await getWsTicket();
      if (this.closed) return;
      const socket = new WebSocket(wsUrl(ticket));
      this.ws = socket;

      socket.onopen = () => {
        this.retry = 0;
        this.onStatus(true, false);
      };
      socket.onmessage = (e) => {
        try {
          this.onEvent(JSON.parse(e.data) as ChatEvent);
        } catch {
          // Ignore malformed frames.
        }
      };
      socket.onclose = () => {
        if (this.ws === socket) this.ws = null;
        if (!this.closed) {
          this.onStatus(false, true);
          this.scheduleReconnect();
        }
      };
      socket.onerror = () => socket.close();
    } catch {
      if (!this.closed) {
        this.onStatus(false, true);
        this.scheduleReconnect();
      }
    }
  }

  private scheduleReconnect() {
    if (this.closed || this.timer !== null) return;
    const delay = Math.min(1000 * 2 ** this.retry, 15000);
    this.retry += 1;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      void this.open();
    }, delay);
  }

  close() {
    this.closed = true;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    this.ws?.close();
    this.ws = null;
    this.onStatus(false, false);
  }
}
