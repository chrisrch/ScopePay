package handlers

import (
	"net/http"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/models"
	"github.com/gadzz/scopepay/internal/service"
	"github.com/gin-gonic/gin"
)

type ShareHandler struct {
	svc          *service.ShareService
	deliverables *service.DeliverableService
}

func NewShareHandler(svc *service.ShareService, deliverables *service.DeliverableService) *ShareHandler {
	return &ShareHandler{svc: svc, deliverables: deliverables}
}

func (h *ShareHandler) Get(c *gin.Context) {
	ownerID, ok := currentUserID(c)
	if !ok {
		return
	}

	p, role, err := h.svc.Get(c.Request.Context(), c.Param("token"), ownerID)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	h.respond(c, p, role)
}

func (h *ShareHandler) Approve(c *gin.Context) {
	ownerID, ok := currentUserID(c)
	if !ok {
		return
	}

	p, role, err := h.svc.Approve(c.Request.Context(), c.Param("token"), ownerID)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	h.respond(c, p, role)
}

func (h *ShareHandler) RequestChanges(c *gin.Context) {
	userID, ok := currentUserID(c)
	if !ok {
		return
	}

	var req dto.RequestChangesRequest
	if err := httpx.BindJSON(c, &req); err != nil {
		httpx.WriteError(c, err)
		return
	}

	p, role, err := h.svc.RequestChanges(c.Request.Context(), c.Param("token"), userID, req.Note)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	h.respond(c, p, role)
}

// respond builds the share payload, including the project's deliverables, so
// every share mutation returns a complete view for the page to re-render.
func (h *ShareHandler) respond(c *gin.Context, p *models.Project, role string) {
	items, err := h.deliverables.ListAs(c.Request.Context(), p.ID)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	c.JSON(http.StatusOK, dto.NewShareProjectResponse(p, role, items))
}