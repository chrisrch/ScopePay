package handlers

import (
	"net/http"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/service"
	"github.com/gin-gonic/gin"
)

type ProfileHandler struct {
	svc *service.ProfileService
}

func NewProfileHandler(svc *service.ProfileService) *ProfileHandler {
	return &ProfileHandler{svc: svc}
}

func (h *ProfileHandler) Get(c *gin.Context) {
	if _, ok := currentUserID(c); !ok {
		return
	}

	id, ok := parseUintParam(c, "id")
	if !ok {
		return
	}

	profile, err := h.svc.Get(c.Request.Context(), id)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}

	c.JSON(http.StatusOK, profile)
}

func (h *ProfileHandler) CreateReview(c *gin.Context) {
	clientID, ok := currentUserID(c)
	if !ok {
		return
	}

	projectID, ok := parseUintParam(c, "id")
	if !ok {
		return
	}

	var req dto.CreateReviewRequest
	err := httpx.BindJSON(c, &req)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}

	review, err := h.svc.CreateReview(c.Request.Context(), clientID, projectID, req)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}

	c.JSON(http.StatusCreated, review)
}
