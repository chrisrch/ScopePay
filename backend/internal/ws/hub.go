package ws

import "sync"

// Hub keeps track of the live WebSocket connections for each user.
type Hub struct {
	mu      sync.Mutex
	clients map[uint]map[*Client]struct{}
}

func NewHub() *Hub {
	return &Hub{
		clients: make(map[uint]map[*Client]struct{}),
	}
}

func (h *Hub) Register(c *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if h.clients[c.UserID] == nil {
		h.clients[c.UserID] = make(map[*Client]struct{})
	}
	h.clients[c.UserID][c] = struct{}{}
}

func (h *Hub) Unregister(c *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	set, ok := h.clients[c.UserID]
	if !ok {
		return
	}
	if _, exists := set[c]; exists {
		delete(set, c)
		close(c.Send)
	}
	if len(set) == 0 {
		delete(h.clients, c.UserID)
	}
}

// SendToUsers pushes data to every open connection of the given users.
// Clients whose send buffer is full are disconnected instead of blocking.
func (h *Hub) SendToUsers(userIDs []uint, data []byte) {
	var drop []*Client

	h.mu.Lock()
	for _, id := range userIDs {
		set, ok := h.clients[id]
		if !ok {
			continue
		}
		for c := range set {
			select {
			case c.Send <- data:
			default:
				delete(set, c)
				drop = append(drop, c)
			}
		}
		if len(set) == 0 {
			delete(h.clients, id)
		}
	}
	h.mu.Unlock()

	for _, c := range drop {
		close(c.Send)
		c.Conn.Close()
	}
}

func (h *Hub) Online(userID uint) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	return len(h.clients[userID]) > 0
}

func (h *Hub) OnlineAmong(userIDs []uint) []uint {
	h.mu.Lock()
	defer h.mu.Unlock()
	out := make([]uint, 0, len(userIDs))
	for _, id := range userIDs {
		if len(h.clients[id]) > 0 {
			out = append(out, id)
		}
	}
	return out
}

func (h *Hub) RegisterConn(c *Client) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.clients[c.UserID] == nil {
		h.clients[c.UserID] = make(map[*Client]struct{})
	}
	h.clients[c.UserID][c] = struct{}{}
	return len(h.clients[c.UserID]) == 1
}

func (h *Hub) UnregisterConn(c *Client) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	set, ok := h.clients[c.UserID]
	if !ok {
		return false
	}
	if _, exists := set[c]; !exists {
		return false
	}
	delete(set, c)
	close(c.Send)
	if len(set) == 0 {
		delete(h.clients, c.UserID)
		return true
	}
	return false
}
