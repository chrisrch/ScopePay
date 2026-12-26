package service

import (
	"context"
	"math"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/models"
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

func giveProject(p *models.Project) dto.ProjectResponse {
	return dto.ProjectResponse{
		ID:              p.ID,
		ClientID:        p.ClientID,
		FreelancerName:  p.FreelancerName,
		FreelancerEmail: p.FreelancerEmail,
		Title:           p.Title,
		RawRequest:      p.RawRequest,
		ScopeSummary:    p.ScopeSummary,
		Status:          p.Status,
		CreatedAt:       p.CreatedAt,
		UpdatedAt:       p.UpdatedAt,
	}
}

func giveProjects(projects []models.Project) []dto.ProjectResponse {
	out := make([]dto.ProjectResponse, 0, len(projects))

	for i := range projects {
		out = append(out, giveProject(&projects[i]))
	}

	return out
}

func (s *SearchService) GetProject(ctx context.Context, query dto.ProjectSearchQuery) (dto.PaginatedResponse[dto.ProjectResponse], error) {
	var out dto.PaginatedResponse[dto.ProjectResponse]

	projects, total, err := s.projects.SearchProjects(ctx, query)
	if err != nil {
		return out, err
	}

	totalPages := int64(math.Ceil(float64(total) / float64(query.Limit)))

	out.Data = giveProjects(projects)
	out.Pagination = dto.PaginationResponse{
		Page:       query.Page,
		Limit:      query.Limit,
		Total:      total,
		TotalPages: totalPages,
	}

	return out, nil
}

func (s *SearchService) GetAll(ctx context.Context, query dto.ProjectSearchQuery) (dto.SearchAllResponse, error) {
	var out dto.SearchAllResponse

	users, err := s.GetUser(ctx, dto.UserSearchQuery{
		ID:    query.ID,
		Name:  query.Name,
		Page:  query.Page,
		Limit: query.Limit,
	})
	if err != nil {
		return out, err
	}

	projects, err := s.GetProject(ctx, query)
	if err != nil {
		return out, err
	}

	out.Users = users
	out.Projects = projects
	return out, nil
}
