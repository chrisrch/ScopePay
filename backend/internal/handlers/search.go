package handlers

import (
	"net/http"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/service"
	"github.com/gin-gonic/gin"
)

type SearchHandler struct {
	svc *service.SearchService
}

func NewSearchHandler(svc *service.SearchService) *SearchHandler {
	return &SearchHandler{svc: svc}
}

func (h *SearchHandler) SearchUser(c *gin.Context) {
	var query dto.UserSearchQuery

	if err := c.ShouldBindQuery(&query); err != nil {
		httpx.Error(c, http.StatusBadRequest, httpx.ErrorBody{
			Code: httpx.CodeBadRequest, Message: "invalid query parameters",
		})
		return
	}

	if query.ID == "" && query.Name == "" {
		httpx.Error(c, http.StatusBadRequest, httpx.ErrorBody{
			Code: httpx.CodeBadRequest, Message: "either ID or name must be provided",
		})
		return
	}

	if query.Limit > 20 {
		query.Limit = 20
	}

	if query.Page < 1 || query.Limit < 1 {
		httpx.Error(c, http.StatusBadRequest, httpx.ErrorBody{
			Code: httpx.CodeBadRequest, Message: "invalid pagination parameters",
		})
		return
	}

	res, err := h.svc.GetUser(c, query)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}

	c.JSON(http.StatusOK, res)
}

func (h *SearchHandler) SearchProject(c *gin.Context) {
	var query dto.ProjectSearchQuery

	if err := c.ShouldBindQuery(&query); err != nil {
		httpx.Error(c, http.StatusBadRequest, httpx.ErrorBody{
			Code: httpx.CodeBadRequest, Message: "invalid query parameters",
		})
		return
	}

	if query.ID == "" && query.Name == "" {
		httpx.Error(c, http.StatusBadRequest, httpx.ErrorBody{
			Code: httpx.CodeBadRequest, Message: "either ID or name must be provided",
		})
		return
	}

	if query.Limit > 20 {
		query.Limit = 20
	}

	if query.Page < 1 || query.Limit < 1 {
		httpx.Error(c, http.StatusBadRequest, httpx.ErrorBody{
			Code: httpx.CodeBadRequest, Message: "invalid pagination parameters",
		})
		return
	}

	userId, ok := currentUserID(c)
	if !ok {
		return
	}

	query.UserID = userId

	res, err := h.svc.GetProject(c, query)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}

	c.JSON(http.StatusOK, res)
}

func (h *SearchHandler) SearchAll(c *gin.Context) {
	var query dto.ProjectSearchQuery

	if err := c.ShouldBindQuery(&query); err != nil {
		httpx.Error(c, http.StatusBadRequest, httpx.ErrorBody{
			Code: httpx.CodeBadRequest, Message: "invalid query parameters",
		})
		return
	}

	if query.ID == "" && query.Name == "" {
		httpx.Error(c, http.StatusBadRequest, httpx.ErrorBody{
			Code: httpx.CodeBadRequest, Message: "either ID or name must be provided",
		})
		return
	}

	if query.Limit > 20 {
		query.Limit = 20
	}

	if query.Page < 1 || query.Limit < 1 {
		httpx.Error(c, http.StatusBadRequest, httpx.ErrorBody{
			Code: httpx.CodeBadRequest, Message: "invalid pagination parameters",
		})
		return
	}

	userId, ok := currentUserID(c)
	if !ok {
		return
	}

	query.UserID = userId

	res, err := h.svc.GetAll(c, query)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}

	c.JSON(http.StatusOK, res)
}
