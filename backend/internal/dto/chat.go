package dto

import (
	"time"

	"github.com/gadzz/scopepay/internal/models"
)

type OtherUser struct {
	ID           uint   `json:"id"`
	Email        string `json:"email"`
	Name         string `json:"name"`
	Role         string `json:"role"`
	ShowPresence bool   `json:"showPresence"`
	Online       bool   `json:"online"`
}

type PresenceResponse struct {
	UserID  uint `json:"userId"`
	Online  bool `json:"online"`
	Visible bool `json:"visible"`
}

type UpdatePresenceRequest struct {
	ShowPresence bool `json:"showPresence"`
}

type ConversationRequest struct {
	UserID uint `json:"userId" binding:"required,gt=0"`
}

type ConversationResponse struct {
	ID           uint            `json:"id"`
	ClientID     uint            `json:"clientId"`
	FreelancerID uint            `json:"freelancerId"`
	OtherUser    OtherUser       `json:"otherUser"`
	Unread       int64           `json:"unread"`
	LastMessage  *models.Message `json:"lastMessage"`
	UpdatedAt    time.Time       `json:"updatedAt"`
}

type SendMessageRequest struct {
	Body string `json:"body" binding:"required,max=2000"`
}

type CreateChatTicket struct {
	UserID  uint
	Role    string
	Expires time.Time
}

type ChatTicket struct {
	UserID  uint
	Role    string
	Expires time.Time
}

type ChatTicketResponse struct {
	Ticket    string    `json:"ticket"`
	ExpiresAt time.Time `json:"expiresAt"`
}

// ChatEvent is the JSON payload pushed over the WebSocket.
type ChatEvent struct {
	Type           string          `json:"type"`
	Message        *models.Message `json:"message,omitempty"`
	ConversationID uint            `json:"conversationId,omitempty"`
	ReaderID       uint            `json:"readerId,omitempty"`
	ReadAt         *time.Time      `json:"readAt,omitempty"`
	// Presence events
	UserID  uint  `json:"userId,omitempty"`
	Online  bool  `json:"online"`
	Visible *bool `json:"visible,omitempty"`
}
