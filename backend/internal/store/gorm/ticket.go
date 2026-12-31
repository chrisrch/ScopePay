package gorm

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"sync"
	"time"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/httpx"
)

// TicketStore keeps short-lived, single-use WebSocket tickets in memory.
type TicketStore struct {
	mu      sync.Mutex
	tickets map[string]dto.ChatTicket
}

func NewTicketStore() *TicketStore {
	return &TicketStore{
		tickets: make(map[string]dto.ChatTicket),
	}
}

func (s *TicketStore) Generate(ctx context.Context, ticket dto.ChatTicket) (string, error) {
	if err := ctx.Err(); err != nil {
		return "", err
	}

	var b [32]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", err
	}
	token := hex.EncodeToString(b[:])

	s.mu.Lock()
	defer s.mu.Unlock()

	now := time.Now()
	for key, t := range s.tickets {
		if now.After(t.Expires) {
			delete(s.tickets, key)
		}
	}
	s.tickets[token] = ticket

	return token, nil
}

func (s *TicketStore) Consume(ctx context.Context, ticket string) (*dto.ChatTicket, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	data, ok := s.tickets[ticket]
	if !ok {
		return nil, httpx.NewUnauthorizedError("invalid or expired websocket ticket")
	}
	delete(s.tickets, ticket)

	if time.Now().After(data.Expires) {
		return nil, httpx.NewUnauthorizedError("websocket ticket expired")
	}

	return &data, nil
}
