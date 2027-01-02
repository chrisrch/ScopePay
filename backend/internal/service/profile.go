package service

import (
	"context"
	"math"
	"strings"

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

// Get returns the public profile for any user. Both roles show their
// completed projects and the reviews they received (client -> freelancer and
// freelancer -> client), so either side can judge trustworthiness.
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

	userNames := map[uint]string{}
	userName := func(id uint) string {
		if name, ok := userNames[id]; ok {
			return name
		}
		name := ""
		if user, err := s.users.GetByID(ctx, id); err == nil {
			name = user.Name
		}
		userNames[id] = name
		return name
	}

	var projects []models.Project
	if u.Role == models.RoleClient {
		projects, err = s.projects.ListCompletedByClient(ctx, u.ID)
	} else {
		projects, err = s.projects.ListCompletedByFreelancer(ctx, u.ID)
	}
	if err != nil {
		return nil, err
	}

	for i := range projects {
		p := &projects[i]
		var clientName, freelancerName string
		if u.Role == models.RoleClient {
			freelancerName = userName(p.FreelancerID)
		} else {
			clientName = userName(p.ClientID)
		}
		out.CompletedProjects = append(out.CompletedProjects, givePortfolioProject(p, clientName, freelancerName))
	}

	reviews, err := s.reviews.ListByRevieweeID(ctx, u.ID)
	if err != nil {
		return nil, err
	}

	for i := range reviews {
		out.Reviews = append(out.Reviews, giveReview(&reviews[i], userName(reviews[i].ReviewerID)))
	}

	count, avg, err := s.reviews.StatsByRevieweeID(ctx, u.ID)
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

func givePortfolioProject(p *models.Project, clientName, freelancerName string) dto.PortfolioProjectResponse {
	var total int64
	currency := "USD"
	for _, m := range p.Milestones {
		total += m.AmountCents
		if m.Currency != "" {
			currency = m.Currency
		}
	}

	return dto.PortfolioProjectResponse{
		ID:               p.ID,
		Title:            p.Title,
		ScopeSummary:     p.ScopeSummary,
		CompletedAt:      p.UpdatedAt,
		MilestoneCount:   len(p.Milestones),
		TotalAmountCents: total,
		Currency:         currency,
		ClientName:       clientName,
		FreelancerName:   freelancerName,
	}
}

func giveReview(r *models.Review, reviewerName string) dto.ReviewResponse {
	out := dto.ReviewResponse{
		ID:           r.ID,
		ProjectID:    r.ProjectID,
		ReviewerID:   r.ReviewerID,
		ReviewerName: reviewerName,
		ReviewerRole: r.ReviewerRole,
		Rating:       r.Rating,
		Comment:      r.Comment,
		CreatedAt:    r.CreatedAt,
	}
	if r.Project != nil {
		out.ProjectTitle = r.Project.Title
	}
	return out
}

// CreateReview lets either participant of a completed project review the
// other side: the client reviews the freelancer, the freelancer reviews the
// client. One review per participant per project.
func (s *ProfileService) CreateReview(ctx context.Context, userID, projectID uint, req dto.CreateReviewRequest) (*dto.ReviewResponse, error) {
	p, err := s.projects.GetByID(ctx, projectID)
	if err != nil {
		return nil, err
	}

	reviewer, err := s.users.GetByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	var reviewerRole string
	var revieweeID uint

	switch {
	case p.ClientID == userID:
		reviewerRole = models.RoleClient
		revieweeID = p.FreelancerID
	case p.FreelancerID == userID || (p.FreelancerEmail != "" && strings.EqualFold(reviewer.Email, p.FreelancerEmail)):
		reviewerRole = models.RoleFreelancer
		revieweeID = p.ClientID
	default:
		return nil, httpx.NewForbiddenError("only the project's participants can leave a review")
	}

	if p.Status != models.ProjectComplete {
		return nil, httpx.NewStateError("only a completed project can be reviewed")
	}

	if _, err := s.reviews.GetByProjectAndReviewer(ctx, projectID, userID); err == nil {
		return nil, httpx.NewStateError("you have already reviewed this project")
	} else if err != httpx.ErrNotFound {
		return nil, err
	}

	r := &models.Review{
		ProjectID:    projectID,
		ClientID:     p.ClientID,
		FreelancerID: p.FreelancerID,
		ReviewerID:   userID,
		ReviewerRole: reviewerRole,
		RevieweeID:   revieweeID,
		Rating:       req.Rating,
		Comment:      req.Comment,
	}

	if err := s.reviews.Create(ctx, r); err != nil {
		return nil, err
	}

	res := giveReview(r, reviewer.Name)
	res.ProjectTitle = p.Title
	return &res, nil
}
