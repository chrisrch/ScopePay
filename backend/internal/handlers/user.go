package handlers

import (
	"net/http"
	"strconv"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/service"
	"github.com/gin-gonic/gin"
)

type UserHandler struct {
	svc *service.UserService
}

func NewUserHandler(svc *service.UserService) *UserHandler {
	return &UserHandler{svc: svc}
}

func (h *UserHandler) ListByName(c *gin.Context) {
	userRole, ok := currentUserRole(c)
	if !ok {
		return
	}

	var req dto.UserRequest
	err := httpx.BindJSON(c, &req)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}

	users, err := h.svc.FindByName(c, userRole, req)
	if err != nil {
		httpx.Error(c, http.StatusNotFound, httpx.ErrorBody{
			Code: httpx.CodeNotFound, Message: "user not found",
		})
		return
	}
	c.JSON(http.StatusOK, users)
}

func (h *UserHandler) GetUser(c *gin.Context) {
	userRole, ok := currentUserRole(c)
	if !ok {
		return
	}

	id64, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		httpx.Error(c, http.StatusBadRequest, httpx.ErrorBody{
			Code: httpx.CodeBadRequest, Message: "invalid user id",
		})
		return
	}
	user, err := h.svc.FindById(c, userRole, uint(id64))
	if err != nil {
		httpx.Error(c, http.StatusNotFound, httpx.ErrorBody{
			Code: httpx.CodeNotFound, Message: "user not found",
		})
		return
	}

	c.JSON(http.StatusOK, user)

}
