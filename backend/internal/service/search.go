package service

import (
	"context"
	"math"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/store"
)

type SearchService struct {
	projects store.ProjectStore
	users    store.UserStore
}

func NewSearchService(users store.UserStore, projects store.ProjectStore) *SearchService {
	return &SearchService{users: users, projects: projects}
}

func (s *SearchService) GetUser(ctx context.Context, query dto.UserSearchQuery) (dto.PaginatedResponse[dto.UserResponse], error) {

	var out dto.PaginatedResponse[dto.UserResponse]

	u, total, err := s.users.SearchUsers(ctx, query)
	if err != nil {
		return out, err
	}

	totalPages := int64(math.Ceil(float64(total) / float64(query.Limit)))

	out.Data = giveUsers(u)
	out.Pagination = dto.PaginationResponse{
		Page:       query.Page,
		Limit:      query.Limit,
		Total:      total,
		TotalPages: totalPages,
	}

	return out, nil
}
