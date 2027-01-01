package service

import (
	"context"
	"strings"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/models"
	"github.com/gadzz/scopepay/internal/store"
)

type UserService struct {
	users store.UserStore
}

func NewUserService(users store.UserStore) *UserService {
	return &UserService{users: users}
}

func giveUser(user *models.User) *dto.UserResponse {
	return &dto.UserResponse{
		ID:           user.ID,
		Name:         user.Name,
		Role:         user.Role,
		Email:        user.Email,
		ShowPresence: user.ShowPresence,
	}
}

func giveUsers(users []models.User) []dto.UserResponse {
	out := make([]dto.UserResponse, 0, len(users))

	for _, user := range users {
		out = append(out, *giveUser(&user))
	}

	return out
}

func (s *UserService) FindByName(ctx context.Context, role string, req dto.UserRequest) ([]dto.UserResponse, error) {
	name := strings.ToLower(strings.TrimSpace(req.Name))
	if !models.IsValidRole(role) {
		return nil, httpx.NewValidationError(map[string]string{"role": "role must be client or freelancer"})
	}

	out, err := s.users.GetByName(ctx, role, name)
	if err != nil {
		return nil, err
	}

	return giveUsers(out), nil
}

func (s *UserService) FindById(ctx context.Context, role string, id uint) (*dto.UserResponse, error) {
	u, err := s.users.GetByIDRole(ctx, role, id)
	if err != nil {
		return nil, err
	}

	return giveUser(u), nil
}
