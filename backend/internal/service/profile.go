package service

import (
	"context"
	"math"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/models"
	"github.com/gadzz/scopepay/internal/store"
)

type ProfileService struct {
	users    store.UserStore
	projects store.ProjectStore
	reviews  store.ReviewStore
}

func NewProfileService(users store.UserStore, projects store.ProjectStore, reviews store.ReviewStore) *ProfileService {
	return &ProfileService{users: users, projects: projects, reviews: reviews}
}

func (s *ProfileService) Get(ctx context.Context, targetID uint) (*dto.UserProfileResponse, error) {
	u, err := s.users.GetByID(ctx, targetID)
	if err != nil {
		return nil, err
	}

	out := &dto.UserProfileResponse{
		ID:                u.ID,
		Name:              u.Name,
		Email:             u.Email,
		Role:              u.Role,
		CreatedAt:         u.CreatedAt,
		CompletedProjects: []dto.PortfolioProjectResponse{},
		Reviews:           []dto.ReviewResponse{},
	}

	projects, err := s.projects.ListCompletedByFreelancer(ctx, u.ID)
	if err != nil {
		return nil, err
	}

	clientNames := map[uint]string{}
	clientName := func(id uint) string {
		if name, ok := clientNames[id]; ok {
			return name
		}
		name := ""
		if client, err := s.users.GetByID(ctx, id); err == nil {
			name = client.Name
		}
		clientNames[id] = name
		return name
	}

	for i := range projects {
		out.CompletedProjects = append(out.CompletedProjects, givePortfolioProject(&projects[i], clientName(projects[i].ClientID)))
	}

	reviews, err := s.reviews.ListByFreelancerID(ctx, u.ID)
	if err != nil {
		return nil, err
	}

	for i := range reviews {
		out.Reviews = append(out.Reviews, giveReview(&reviews[i], clientName(reviews[i].ClientID)))
	}

	count, avg, err := s.reviews.StatsByFreelancerID(ctx, u.ID)
	if err != nil {
		return nil, err
	}

	out.Stats = dto.ProfileStats{
		CompletedProjects: len(out.CompletedProjects),
		ReviewCount:       int(count),
		AvgRating:         math.Round(avg*10) / 10,
	}

	return out, nil
}

func givePortfolioProject(p *models.Project, clientName string) dto.PortfolioProjectResponse {

	return dto.PortfolioProjectResponse{
		ID:             p.ID,
		Title:          p.Title,
		ScopeSummary:   p.ScopeSummary,
		CompletedAt:    p.UpdatedAt,
		MilestoneCount: len(p.Milestones),
		ClientName:     clientName,
	}
}

func giveReview(r *models.Review, clientName string) dto.ReviewResponse {
	out := dto.ReviewResponse{
		ID:         r.ID,
		ProjectID:  r.ProjectID,
		ClientName: clientName,
		Rating:     r.Rating,
		Comment:    r.Comment,
		CreatedAt:  r.CreatedAt,
	}
	if r.Project != nil {
		out.ProjectTitle = r.Project.Title
	}
	return out
}

func (s *ProfileService) CreateReview(ctx context.Context, clientID, projectID uint, req dto.CreateReviewRequest) (*dto.ReviewResponse, error) {
	p, err := s.projects.GetByID(ctx, projectID)
	if err != nil {
		return nil, err
	}

	if p.ClientID != clientID {
		return nil, httpx.NewForbiddenError("only the project's client can leave a review")
	}

	if p.Status != models.ProjectComplete {
		return nil, httpx.NewStateError("only a completed project can be reviewed")
	}

	if _, err := s.reviews.GetByProjectID(ctx, projectID); err == nil {
		return nil, httpx.NewStateError("this project has already been reviewed")
	} else if err != httpx.ErrNotFound {
		return nil, err
	}

	r := &models.Review{
		ProjectID:    projectID,
		ClientID:     clientID,
		FreelancerID: p.FreelancerID,
		Rating:       req.Rating,
		Comment:      req.Comment,
	}

	if err := s.reviews.Create(ctx, r); err != nil {
		return nil, err
	}

	client, err := s.users.GetByID(ctx, clientID)
	if err != nil {
		return nil, err
	}

	res := giveReview(r, client.Name)
	res.ProjectTitle = p.Title
	return &res, nil
}
