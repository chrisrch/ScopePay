package service

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/models"
	"github.com/gadzz/scopepay/internal/store"
)

type ChatService struct {
	users    store.UserStore
	messages store.MessageStore
	chats    store.ChatStore
	tickets  store.TicketStore
	hub      Broadcaster
}

type Broadcaster interface {
	SendToUsers(userIDs []uint, data []byte)
	OnlineAmong(userIDs []uint) []uint
}

func NewChatService(users store.UserStore, messages store.MessageStore, chats store.ChatStore, tickets store.TicketStore, hub Broadcaster) *ChatService {
	return &ChatService{
		users:    users,
		messages: messages,
		chats:    chats,
		tickets:  tickets,
		hub:      hub,
	}
}

func otherUserDTO(u *models.User, online bool) dto.OtherUser {
	visible := online && u.ShowPresence
	return dto.OtherUser{
		ID:           u.ID,
		Email:        u.Email,
		Name:         u.Name,
		Role:         u.Role,
		ShowPresence: u.ShowPresence,
		Online:       visible,
	}
}

func giveConversation(c *models.Conversation, other models.User, unread int64, last *models.Message, online bool) dto.ConversationResponse {
	return dto.ConversationResponse{
		ID:           c.ID,
		ClientID:     c.ClientID,
		FreelancerID: c.FreelancerID,
		OtherUser:    otherUserDTO(&other, online),
		Unread:       unread,
		LastMessage:  last,
		UpdatedAt:    c.UpdatedAt,
	}
}

// OpenConversation returns the existing conversation for the caller/target
// pair, or creates it. Caller and target must be opposite roles.
func (s *ChatService) OpenConversation(ctx context.Context, callerRole string, callerId, targetId uint) (*dto.ConversationResponse, error) {
	var clientId, freelancerId uint

	if callerRole != RoleClient && callerRole != RoleFreelancer {
		return nil, httpx.ErrForbidden
	}

	if targetId == callerId {
		return nil, httpx.NewValidationError(
			map[string]string{"target": "can't chat with self"},
		)
	}

	target, err := s.users.GetByID(ctx, targetId)
	if err != nil {
		return nil, err
	}

	if target.Role == callerRole {
		return nil, httpx.NewValidationError(
			map[string]string{"target": "can't chat with same role"},
		)
	}

	if callerRole == RoleClient {
		clientId = callerId
		freelancerId = targetId
	} else {
		clientId = targetId
		freelancerId = callerId
	}

	chat, err := s.chats.FindOrCreatePair(ctx, clientId, freelancerId)
	if err != nil {
		return nil, err
	}

	last, err := s.messages.LastMessage(ctx, chat.ID)
	if err != nil && err != httpx.ErrNotFound {
		return nil, err
	}

	unread, err := s.messages.UnreadCountByConversation(ctx, callerId, chat.ID)
	if err != nil {
		return nil, err
	}

	var otherId uint
	if chat.ClientID == callerId {
		otherId = chat.FreelancerID
	} else {
		otherId = chat.ClientID
	}
	other, err := s.users.GetByID(ctx, otherId)
	if err != nil {
		return nil, err
	}

	online := s.hub != nil && containsID(s.hub.OnlineAmong([]uint{otherId}), otherId)
	resp := giveConversation(chat, *other, unread, last, online)
	return &resp, nil
}

func (s *ChatService) ListConversations(ctx context.Context, userId uint) ([]dto.ConversationResponse, error) {
	out := []dto.ConversationResponse{}

	chats, err := s.chats.ListForUser(ctx, userId)
	if err != nil {
		return out, err
	}

	for i := range chats {
		c := &chats[i]

		unread, err := s.messages.UnreadCountByConversation(ctx, userId, c.ID)
		if err != nil {
			return out, err
		}

		last, err := s.messages.LastMessage(ctx, c.ID)
		if err != nil && err != httpx.ErrNotFound {
			return out, err
		}

		otherId := c.FreelancerID
		if c.FreelancerID == userId {
			otherId = c.ClientID
		}
		other, err := s.users.GetByID(ctx, otherId)
		if err != nil {
			return out, err
		}

		online := s.hub != nil && len(s.hub.OnlineAmong([]uint{otherId})) > 0
		out = append(out, giveConversation(c, *other, unread, last, online))
	}

	return out, nil
}

func containsID(ids []uint, target uint) bool {
	for _, id := range ids {
		if id == target {
			return true
		}
	}
	return false
}

// partnerIDs returns the IDs of everyone sharing a conversation with userID.
func (s *ChatService) partnerIDs(ctx context.Context, userID uint) ([]uint, error) {
	chats, err := s.chats.ListForUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	seen := make(map[uint]struct{}, len(chats))
	out := make([]uint, 0, len(chats))
	for _, c := range chats {
		other := c.FreelancerID
		if c.FreelancerID == userID {
			other = c.ClientID
		}
		if _, ok := seen[other]; !ok {
			seen[other] = struct{}{}
			out = append(out, other)
		}
	}
	return out, nil
}

// PresenceSnapshot returns the current online state of the caller's
// conversation partners plus the caller's own showPresence setting.
func (s *ChatService) PresenceSnapshot(ctx context.Context, userID uint) ([]dto.PresenceResponse, bool, error) {
	me, err := s.users.GetByID(ctx, userID)
	if err != nil {
		return nil, false, err
	}

	partners, err := s.partnerIDs(ctx, userID)
	if err != nil {
		return nil, false, err
	}

	out := make([]dto.PresenceResponse, 0, len(partners))
	for _, id := range partners {
		u, err := s.users.GetByID(ctx, id)
		if err != nil {
			continue
		}
		online := false
		if u.ShowPresence && s.hub != nil && len(s.hub.OnlineAmong([]uint{id})) > 0 {
			online = true
		}
		out = append(out, dto.PresenceResponse{UserID: id, Online: online, Visible: u.ShowPresence})
	}

	return out, me.ShowPresence, nil
}

// BroadcastPresence notifies the user's partners that they came online or
// went offline (or changed visibility).
func (s *ChatService) BroadcastPresence(ctx context.Context, userID uint, online bool) {
	if s.hub == nil {
		return
	}
	u, err := s.users.GetByID(ctx, userID)
	if err != nil {
		return
	}

	partners, err := s.partnerIDs(ctx, userID)
	if err != nil || len(partners) == 0 {
		return
	}

	visible := u.ShowPresence
	s.publish(partners, dto.ChatEvent{
		Type:    "presence",
		UserID:  userID,
		Online:  online && visible,
		Visible: &visible,
	})
}

// SetShowPresence updates whether others can see this user's online status
// and notifies partners.
func (s *ChatService) SetShowPresence(ctx context.Context, userID uint, show bool) error {
	if err := s.users.UpdatePresence(ctx, userID, show); err != nil {
		return err
	}

	online := s.hub != nil && len(s.hub.OnlineAmong([]uint{userID})) > 0
	s.BroadcastPresence(ctx, userID, online)
	return nil
}

func (s *ChatService) participant(ctx context.Context, userId, convId uint) (*models.Conversation, error) {
	c, err := s.chats.GetByID(ctx, convId)
	if err != nil {
		return nil, err
	}
	if c.ClientID != userId && c.FreelancerID != userId {
		return nil, httpx.ErrNotFound
	}
	return c, nil
}

// ListMessages returns up to limit messages for a conversation, newest first.
// Pass beforeId to page back through older history.
func (s *ChatService) ListMessages(ctx context.Context, userId, convId, before uint, limit uint) ([]models.Message, error) {
	if _, err := s.participant(ctx, userId, convId); err != nil {
		return nil, err
	}

	if limit == 0 {
		limit = 30
	}
	if limit > 100 {
		limit = 100
	}

	out, err := s.messages.ListByConversation(ctx, convId, before, limit)
	if err != nil {
		return nil, err
	}
	if out == nil {
		out = []models.Message{}
	}
	return out, nil
}

// SendMessage stores a message for a conversation and pushes it over the
// WebSocket to both participants.
func (s *ChatService) SendMessage(ctx context.Context, userId, convId uint, body string) (*models.Message, error) {
	c, err := s.participant(ctx, userId, convId)
	if err != nil {
		return nil, err
	}

	body = strings.TrimSpace(body)
	if body == "" {
		return nil, httpx.NewValidationError(map[string]string{"body": "message can't be empty"})
	}

	m := &models.Message{
		ConversationID: convId,
		SenderID:       userId,
		Body:           body,
		CreatedAt:      time.Now(),
	}
	if err := s.messages.Create(ctx, m); err != nil {
		return nil, err
	}

	if err := s.chats.Touch(ctx, convId); err != nil {
		return nil, err
	}

	s.publish([]uint{c.ClientID, c.FreelancerID}, dto.ChatEvent{
		Type:    "message",
		Message: m,
	})

	return m, nil
}

// MarkRead marks every message from the other participant as read and
// notifies them over the WebSocket.
func (s *ChatService) MarkRead(ctx context.Context, userId, convId uint) error {
	c, err := s.participant(ctx, userId, convId)
	if err != nil {
		return err
	}

	if err := s.messages.MarkRead(ctx, convId, userId); err != nil {
		return err
	}

	now := time.Now()
	otherId := c.FreelancerID
	if c.FreelancerID == userId {
		otherId = c.ClientID
	}
	s.publish([]uint{otherId}, dto.ChatEvent{
		Type:           "read",
		ConversationID: convId,
		ReaderID:       userId,
		ReadAt:         &now,
	})

	return nil
}

func (s *ChatService) UnreadTotal(ctx context.Context, userId uint) (int64, error) {
	return s.messages.UnreadCounts(ctx, userId)
}

func (s *ChatService) GenerateWSTicket(ctx context.Context, userId uint, role string, ttl time.Duration) (*dto.ChatTicketResponse, error) {
	if _, err := s.users.GetByID(ctx, userId); err != nil {
		return nil, err
	}

	expires := time.Now().Add(ttl)
	ticket := dto.ChatTicket{
		UserID:  userId,
		Role:    role,
		Expires: expires,
	}

	tok, err := s.tickets.Generate(ctx, ticket)
	if err != nil {
		return nil, err
	}

	return &dto.ChatTicketResponse{Ticket: tok, ExpiresAt: expires}, nil
}

// ConsumeWSTicket validates and burns a single-use ticket, returning the
// authenticated user identity.
func (s *ChatService) ConsumeWSTicket(ctx context.Context, ticket string) (*dto.ChatTicket, error) {
	if strings.TrimSpace(ticket) == "" {
		return nil, httpx.NewUnauthorizedError("missing websocket ticket")
	}
	return s.tickets.Consume(ctx, ticket)
}

func (s *ChatService) publish(userIDs []uint, event dto.ChatEvent) {
	if s.hub == nil {
		return
	}
	data, err := json.Marshal(event)
	if err != nil {
		return
	}
	s.hub.SendToUsers(userIDs, data)
}
