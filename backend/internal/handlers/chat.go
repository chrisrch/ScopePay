package handlers

import (
	"context"
	"net/http"
	"strconv"
	"time"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/service"
	"github.com/gadzz/scopepay/internal/ws"
	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

const wsTicketTTL = 60 * time.Second

type ChatHandler struct {
	hub      *ws.Hub
	upgrader websocket.Upgrader
	svc      *service.ChatService
}

func NewChatHandler(svc *service.ChatService, hub *ws.Hub, upgrader websocket.Upgrader) *ChatHandler {
	return &ChatHandler{svc: svc, hub: hub, upgrader: upgrader}
}

func (h *ChatHandler) Presence(c *gin.Context) {
	userId, ok := currentUserID(c)
	if !ok {
		return
	}

	presence, showPresence, err := h.svc.PresenceSnapshot(c.Request.Context(), userId)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"presence":     presence,
		"showPresence": showPresence,
	})
}

func (h *ChatHandler) UpdatePresence(c *gin.Context) {
	userId, ok := currentUserID(c)
	if !ok {
		return
	}

	var req dto.UpdatePresenceRequest
	if err := httpx.BindJSON(c, &req); err != nil {
		httpx.WriteError(c, err)
		return
	}

	if err := h.svc.SetShowPresence(c.Request.Context(), userId, req.ShowPresence); err != nil {
		httpx.WriteError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"showPresence": req.ShowPresence})
}

func (h *ChatHandler) ListConversations(c *gin.Context) {
	userId, ok := currentUserID(c)
	if !ok {
		return
	}

	convs, err := h.svc.ListConversations(c.Request.Context(), userId)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	c.JSON(http.StatusOK, convs)
}

func (h *ChatHandler) OpenConversation(c *gin.Context) {
	userId, ok := currentUserID(c)
	if !ok {
		return
	}
	role, ok := currentUserRole(c)
	if !ok {
		return
	}

	var req dto.ConversationRequest
	if err := httpx.BindJSON(c, &req); err != nil {
		httpx.WriteError(c, err)
		return
	}

	conv, err := h.svc.OpenConversation(c.Request.Context(), role, userId, req.UserID)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	c.JSON(http.StatusOK, conv)
}

func (h *ChatHandler) ListMessages(c *gin.Context) {
	userId, ok := currentUserID(c)
	if !ok {
		return
	}
	convId, ok := parseUintParam(c, "id")
	if !ok {
		return
	}

	var before, limit uint
	if v := c.Query("before"); v != "" {
		n, err := strconv.ParseUint(v, 10, 64)
		if err != nil {
			httpx.Error(c, http.StatusBadRequest, httpx.ErrorBody{
				Code: httpx.CodeBadRequest, Message: "invalid before cursor",
			})
			return
		}
		before = uint(n)
	}
	if v := c.Query("limit"); v != "" {
		n, err := strconv.ParseUint(v, 10, 64)
		if err != nil {
			httpx.Error(c, http.StatusBadRequest, httpx.ErrorBody{
				Code: httpx.CodeBadRequest, Message: "invalid limit",
			})
			return
		}
		limit = uint(n)
	}

	msgs, err := h.svc.ListMessages(c.Request.Context(), userId, convId, before, limit)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	c.JSON(http.StatusOK, msgs)
}

func (h *ChatHandler) SendMessage(c *gin.Context) {
	userId, ok := currentUserID(c)
	if !ok {
		return
	}
	convId, ok := parseUintParam(c, "id")
	if !ok {
		return
	}

	var req dto.SendMessageRequest
	if err := httpx.BindJSON(c, &req); err != nil {
		httpx.WriteError(c, err)
		return
	}

	msg, err := h.svc.SendMessage(c.Request.Context(), userId, convId, req.Body)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	c.JSON(http.StatusCreated, msg)
}

func (h *ChatHandler) MarkRead(c *gin.Context) {
	userId, ok := currentUserID(c)
	if !ok {
		return
	}
	convId, ok := parseUintParam(c, "id")
	if !ok {
		return
	}

	if err := h.svc.MarkRead(c.Request.Context(), userId, convId); err != nil {
		httpx.WriteError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ChatHandler) UnreadTotal(c *gin.Context) {
	userId, ok := currentUserID(c)
	if !ok {
		return
	}

	total, err := h.svc.UnreadTotal(c.Request.Context(), userId)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"unread": total})
}

func (h *ChatHandler) RequestTicket(c *gin.Context) {
	userId, ok := currentUserID(c)
	if !ok {
		return
	}
	role, ok := currentUserRole(c)
	if !ok {
		return
	}

	resp, err := h.svc.GenerateWSTicket(c.Request.Context(), userId, role, wsTicketTTL)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	c.JSON(http.StatusCreated, resp)
}

// ServeWS upgrades the connection. The browser can't send Authorization
// headers on a WebSocket, so authentication uses a single-use ticket created
// from POST /chat/ws-ticket (?ticket=...).
func (h *ChatHandler) ServeWS(c *gin.Context) {
	ticket, err := h.svc.ConsumeWSTicket(c.Request.Context(), c.Query("ticket"))
	if err != nil {
		httpx.WriteError(c, err)
		return
	}

	conn, err := h.upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}

	client := &ws.Client{
		Hub:    h.hub,
		Conn:   conn,
		Send:   make(chan []byte, 64),
		UserID: ticket.UserID,
	}

	first := h.hub.RegisterConn(client)
	if first {
		go h.svc.BroadcastPresence(context.Background(), ticket.UserID, true)
	}
	client.OnDisconnect = func() {
		if !h.hub.Online(ticket.UserID) {
			go h.svc.BroadcastPresence(context.Background(), ticket.UserID, false)
		}
	}

	go client.WritePump()
	go client.ReadPump()
}
