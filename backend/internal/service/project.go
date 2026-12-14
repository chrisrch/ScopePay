package service

import (
	"context"
	"crypto/rand"
	"encoding/hex"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/models"
	"github.com/gadzz/scopepay/internal/store"
)

type ProjectService struct {
	projects store.ProjectStore
	users    store.UserStore
}

func NewProjectService(projects store.ProjectStore, users store.UserStore) *ProjectService {
	return &ProjectService{projects: projects, users: users}
}

func newShareToken() (string, error) {
	var b [16]byte
	_, err := rand.Read(b[:])
	if err != nil {
		return "", err
	}
	return hex.EncodeToString(b[:]), nil
}

func (s *ProjectService) Create(ctx context.Context, ownerID uint, role string, req dto.CreateProjectRequest) (*models.Project, error) {
	if role != models.RoleClient {
		return nil, httpx.ErrForbidden
	}

	token, err := newShareToken()

	if err != nil {
		return nil, err
	}

	freelancer, err := s.users.GetByEmail(ctx, req.FreelancerEmail)

	if err != nil {
		return nil, err
	}

	p := &models.Project{
		ClientID:        ownerID,
		FreelancerName:  req.FreelancerName,
		FreelancerEmail: req.FreelancerEmail,
		FreelancerID:    freelancer.ID,
		RawRequest:      req.RawRequest,
		Status:          models.ProjectDraft,
		ShareToken:      token,
	}

	err = s.projects.Create(ctx, p)
	if err != nil {
		return nil, err
	}

	return p, nil
}

func (s *ProjectService) GetOwned(ctx context.Context, ownerID uint, id uint) (*models.Project, error) {
	p, err := s.projects.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if p.ClientID != ownerID {
		return nil, httpx.ErrForbidden
	}
	return p, nil
}

func (s *ProjectService) Get(ctx context.Context, userID uint, role string, id uint) (*models.Project, error) {
	p, err := s.projects.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}

	switch role {
	case models.RoleClient:
		if p.ClientID != userID {
			return nil, httpx.ErrForbidden
		}
	case models.RoleFreelancer:
		return nil, httpx.ErrForbidden // TODO: Access via share link instead of getting the details for project
	default:
		return nil, httpx.ErrForbidden
	}

	return p, nil
}

func (s *ProjectService) ListByRole(ctx context.Context, userID uint, role string) ([]models.Project, error) {
	switch role {
	case models.RoleClient:
		return s.projects.ListByClient(ctx, userID)
	case models.RoleFreelancer:
		return s.projects.ListByFreelancerID(ctx, userID)
	default:
		return nil, httpx.ErrForbidden
	}
}

func (s *ProjectService) Update(ctx context.Context, ownerID, id uint, req dto.UpdateProjectRequest) (*models.Project, error) {
	p, err := s.GetOwned(ctx, ownerID, id)

	if err != nil {
		return nil, err
	}

	if p.Status != models.ProjectDraft && p.Status != models.ProjectSent {
		return nil, httpx.ErrConflict
	}

	if req.FreelancerName != nil {
		p.FreelancerName = *req.FreelancerName
	}

	if req.Title != nil {
		p.Title = *req.Title
	}

	if req.FreelancerEmail != nil {
		p.FreelancerEmail = *req.FreelancerEmail
	}

	if req.RawRequest != nil {
		p.RawRequest = *req.RawRequest
	}

	if req.ScopeSummary != nil {
		p.ScopeSummary = *req.ScopeSummary
	}

	if err := s.projects.Update(ctx, p); err != nil {
		return nil, err
	}

	return p, nil
}

func (s *ProjectService) Send(ctx context.Context, ownerID, id uint) (*models.Project, error) {
	p, err := s.GetOwned(ctx, ownerID, id)
	if err != nil {
		return nil, err
	}

	if p.Status != models.ProjectDraft {
		return nil, httpx.ErrConflict
	}

	if len(p.Milestones) == 0 {
		return nil, httpx.ErrConflict
	}

	p.Status = models.ProjectSent

	if err := s.projects.Update(ctx, p); err != nil {
		return nil, err
	}

	return p, nil
}

func (s *ProjectService) Unlock(ctx context.Context, ownerID, id uint) (*models.Project, error) {
	p, err := s.GetOwned(ctx, ownerID, id)
	if err != nil {
		return nil, err
	}

	if p.Status != models.ProjectRevision {
		return nil, httpx.NewStateError("no change request is pending")
	}

	p.Status = models.ProjectDraft
	p.EditRequestNote = ""

	if err := s.projects.Update(ctx, p); err != nil {
		return nil, err
	}
	return p, nil
}
