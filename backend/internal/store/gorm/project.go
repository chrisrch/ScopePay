package gorm

import (
	"context"
	"errors"

	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/models"
	"github.com/gadzz/scopepay/internal/store"
	pgorm "gorm.io/gorm"
)

type ProjectStore struct {
	db *pgorm.DB
}

func NewProjectStore(db *pgorm.DB) *ProjectStore {
	return &ProjectStore{db: db}
}

// Compile-time interface check:
// Ensures that *ProjectStore implements all methods required by store.ProjectStore.
// The compiler reports an error if any required method is missing or has an incompatible signature.
var _ store.ProjectStore = (*ProjectStore)(nil)

// ctx carries request-scoped information, such as cancellation and deadlines.
// Pass it through the application layers so database operations can respect
// the lifetime of the original HTTP request.
func (s *ProjectStore) Create(ctx context.Context, p *models.Project) error {
	return s.db.WithContext(ctx).Create(p).Error
}

func (s *ProjectStore) GetByID(ctx context.Context, id uint) (*models.Project, error) {
	var out models.Project

	err := s.db.WithContext(ctx).Preload("Milestones").First(&out, id).Error

	if err != nil {
		if errors.Is(err, pgorm.ErrRecordNotFound) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}

	return &out, nil
}

// ListByClient returns the projects the user owns as a client.
func (s *ProjectStore) ListByClient(ctx context.Context, clientID uint) ([]models.Project, error) {
	var out []models.Project

	err := s.db.WithContext(ctx).
		Preload("Milestones").
		Where("client_id = ?", clientID).
		Order("created_at DESC").
		Find(&out).Error

	return out, err
}

// ListByFreelancerEmail returns the projects where the user is the invited
// freelancer. Projects reference the freelancer by email, so the match is
// case-insensitive to tolerate mixed-case input.
func (s *ProjectStore) ListByFreelancerID(ctx context.Context, freelancerID uint) ([]models.Project, error) {
	var out []models.Project

	err := s.db.WithContext(ctx).
		Preload("Milestones").
		Where("freelancer_id = ?", freelancerID).
		Where("status != ?", "draft").
		Order("created_at DESC").
		Find(&out).Error

	return out, err
}

func (s *ProjectStore) GetByShareToken(ctx context.Context, token string) (*models.Project, error) {
	var out models.Project
	err := s.db.WithContext(ctx).Preload("Milestones").Where("share_token = ?", token).First(&out).Error
	if err != nil {
		if errors.Is(err, pgorm.ErrRecordNotFound) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}
	return &out, nil
}

func (s *ProjectStore) Update(ctx context.Context, p *models.Project) error {
	return s.db.WithContext(ctx).Save(p).Error
}
