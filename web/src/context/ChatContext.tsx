import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ChatSocket,
  getPresence,
  getUnreadTotal,
  listConversations,
  listMessages,
  markRead as apiMarkRead,
  openConversation as apiOpenConversation,
  sendMessage as apiSendMessage,
  updatePresence as apiUpdatePresence,
  type ChatEvent,
  type ChatMessage,
  type Conversation,
} from "../api/chat";
import { useAuth } from "../auth/AuthContext";

export type ConnState = "connected" | "reconnecting" | "offline";

export type PresenceState = {
  online: boolean;
  visible: boolean;
};

type ChatContextValue = {
  conversations: Conversation[];
  unreadTotal: number;
  connected: boolean;
  connState: ConnState;
  presence: Record<number, PresenceState>;
  showPresence: boolean;
  setShowPresence: (show: boolean) => Promise<void>;
  /** Conversation currently open on screen; incoming messages there are auto-read. */
  activeConversationId: number | null;
  setActiveConversationId: (id: number | null) => void;
  refreshConversations: () => Promise<void>;
  refreshUnread: () => Promise<void>;
  openConversation: (userId: number) => Promise<Conversation>;
  sendMessage: (convId: number, body: string) => Promise<ChatMessage>;
  markRead: (convId: number) => Promise<void>;
  /** Subscribe to live message/read events. Returns an unsubscribe function. */
  subscribe: (listener: (event: ChatEvent) => void) => () => void;
};

const ChatContext = createContext<ChatContextValue | null>(null);

export function useChat(): ChatContextValue {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used inside <ChatProvider>");
  return ctx;
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [connState, setConnState] = useState<ConnState>("offline");
  const [presence, setPresence] = useState<Record<number, PresenceState>>({});
  const [showPresence, setShowPresenceState] = useState(true);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);

  const listeners = useRef(new Set<(event: ChatEvent) => void>());
  const activeRef = useRef<number | null>(null);
  activeRef.current = activeConversationId;

  const refreshConversations = useCallback(async () => {
    if (!user) {
      setConversations([]);
      return;
    }
    try {
      setConversations(await listConversations());
    } catch {
      // Keep the last known list on transient failures.
    }
  }, [user]);

  const refreshUnread = useCallback(async () => {
    if (!user) {
      setUnreadTotal(0);
      return;
    }
    try {
      const res = await getUnreadTotal();
      setUnreadTotal(res.unread);
    } catch {
      // Ignore.
    }
  }, [user]);

  const refreshPresence = useCallback(async () => {
    if (!user) {
      setPresence({});
      return;
    }
    try {
      const snap = await getPresence();
      const map: Record<number, PresenceState> = {};
      for (const p of snap.presence) {
        map[p.userId] = { online: p.online, visible: p.visible };
      }
      setPresence(map);
      setShowPresenceState(snap.showPresence);
    } catch {
      // Ignore.
    }
  }, [user]);

  const setShowPresence = useCallback(async (show: boolean) => {
    const prev = showPresence;
    setShowPresenceState(show);
    try {
      await apiUpdatePresence(show);
    } catch (e) {
      setShowPresenceState(prev);
      throw e;
    }
  }, [showPresence]);

  const markRead = useCallback(async (convId: number) => {
    try {
      await apiMarkRead(convId);
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unread: 0 } : c)),
      );
      void refreshUnread();
    } catch {
      // Ignore; next refresh corrects state.
    }
  }, [refreshUnread]);

  const openConversation = useCallback(async (userId: number) => {
    const conv = await apiOpenConversation(userId);
    setConversations((prev) => {
      const rest = prev.filter((c) => c.id !== conv.id);
      return [conv, ...rest];
    });
    return conv;
  }, []);

  const sendMessage = useCallback(async (convId: number, body: string) => {
    return apiSendMessage(convId, body);
  }, []);

  const subscribe = useCallback((listener: (event: ChatEvent) => void) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  // Socket lifecycle follows the signed-in user.
  useEffect(() => {
    if (!user) {
      setConnState("offline");
      setConversations([]);
      setUnreadTotal(0);
      setPresence({});
      return;
    }

    void refreshConversations();
    void refreshUnread();
    void refreshPresence();

    const socket = new ChatSocket(
      (event) => {
        if (event.type === "message") {
          const msg = event.message;
          setConversations((prev) => {
            const found = prev.find((c) => c.id === msg.conversationId);
            if (!found) {
              // A new conversation appeared; fetch the full list.
              void refreshConversations();
              return prev;
            }
            const isActive = activeRef.current === msg.conversationId;
            const isMine = msg.senderId === user.id;
            const updated: Conversation = {
              ...found,
              lastMessage: msg,
              updatedAt: msg.createdAt,
              unread: isMine || isActive ? found.unread : found.unread + 1,
            };
            return [updated, ...prev.filter((c) => c.id !== msg.conversationId)];
          });
          if (activeRef.current !== msg.conversationId) {
            void refreshUnread();
          }
          listeners.current.forEach((l) => l(event));
        } else if (event.type === "read") {
          listeners.current.forEach((l) => l(event));
        } else if (event.type === "presence") {
          if (event.userId === user.id) return;
          setPresence((prev) => ({
            ...prev,
            [event.userId]: { online: event.online, visible: event.visible },
          }));
          setConversations((prev) =>
            prev.map((c) =>
              c.otherUser.id === event.userId
                ? {
                    ...c,
                    otherUser: {
                      ...c.otherUser,
                      online: event.online,
                      showPresence: event.visible,
                    },
                  }
                : c,
            ),
          );
        }
      },
      (online, reconnecting) => {
        if (online) {
          setConnState("connected");
          // Catch up on anything missed while disconnected.
          void refreshConversations();
          void refreshUnread();
          void refreshPresence();
        } else {
          setConnState(reconnecting ? "reconnecting" : "offline");
        }
      },
    );

    socket.connect();
    return () => socket.close();
  }, [user, refreshConversations, refreshUnread, refreshPresence]);

  // Messages arriving in the open conversation are marked read automatically.
  useEffect(() => {
    if (!user || activeConversationId === null) return;
    const conv = conversations.find((c) => c.id === activeConversationId);
    if (conv && conv.unread > 0) {
      void markRead(activeConversationId);
    }
  }, [user, activeConversationId, conversations, markRead]);

  const value = useMemo<ChatContextValue>(
    () => ({
      conversations,
      unreadTotal,
      connected: connState === "connected",
      connState,
      presence,
      showPresence,
      setShowPresence,
      activeConversationId,
      setActiveConversationId,
      refreshConversations,
      refreshUnread,
      openConversation,
      sendMessage,
      markRead,
      subscribe,
    }),
    [
      conversations,
      unreadTotal,
      connState,
      presence,
      showPresence,
      setShowPresence,
      activeConversationId,
      refreshConversations,
      refreshUnread,
      openConversation,
      sendMessage,
      markRead,
      subscribe,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

/** Load a conversation's history, including older pages via `before`. */
export async function fetchMessages(convId: number, before?: number): Promise<ChatMessage[]> {
  const page = await listMessages(convId, before, 30);
  return page;
}
