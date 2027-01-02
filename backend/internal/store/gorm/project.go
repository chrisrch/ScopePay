package gorm

import (
	"context"
	"errors"
	"strings"

	"github.com/gadzz/scopepay/internal/dto"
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

var _ store.ProjectStore = (*ProjectStore)(nil)

func (s *ProjectStore) Create(ctx context.Context, p *models.Project) error {
	return s.db.WithContext(ctx).Create(p).Error
}

func (s *ProjectStore) GetByID(ctx context.Context, id uint) (*models.Project, error) {
	var out models.Project

	err := s.db.WithContext(ctx).Preload("Milestones").Preload("Reviews").First(&out, id).Error

	if err != nil {
		if errors.Is(err, pgorm.ErrRecordNotFound) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}

	return &out, nil
}

func (s *ProjectStore) ListByClient(ctx context.Context, clientID uint) ([]models.Project, error) {
	var out []models.Project

	err := s.db.WithContext(ctx).
		Preload("Milestones").
		Where("client_id = ?", clientID).
		Order("created_at DESC").
		Find(&out).Error

	return out, err
}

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
	err := s.db.WithContext(ctx).Preload("Milestones").Preload("Reviews").Where("share_token = ?", token).First(&out).Error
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

func (s *ProjectStore) SearchProjects(ctx context.Context, query dto.ProjectSearchQuery) ([]models.Project, int64, error) {
	var projects []models.Project
	var total int64

	db := s.db.WithContext(ctx).Model(&models.Project{}).Where("(freelancer_id = ? OR client_id = ?)", query.UserID, query.UserID)

	if query.ID != "" {
		db = db.Where("id = ?", query.ID)
	}

	if query.Name != "" {
		like := "%" + strings.ToLower(strings.TrimSpace(query.Name)) + "%"
		db = db.Where("LOWER(title) LIKE ? OR LOWER(raw_request) LIKE ?", like, like)
	}

	if err := db.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (query.Page - 1) * query.Limit

	if err := db.Order("created_at DESC").Limit(query.Limit).Offset(offset).Find(&projects).Error; err != nil {
		return nil, 0, err
	}
	return projects, total, nil
}

func (s *ProjectStore) ListCompletedByFreelancer(ctx context.Context, freelancerID uint) ([]models.Project, error) {
	var out []models.Project

	err := s.db.WithContext(ctx).
		Preload("Milestones").
		Where("freelancer_id = ?", freelancerID).
		Where("status = ?", models.ProjectComplete).
		Order("updated_at DESC").
		Find(&out).Error

	return out, err
}

// ListCompletedByClient returns the client's completed projects (most recent
// first). Used to build the client's profile portfolio.
func (s *ProjectStore) ListCompletedByClient(ctx context.Context, clientID uint) ([]models.Project, error) {
	var out []models.Project

	err := s.db.WithContext(ctx).
		Preload("Milestones").
		Where("client_id = ?", clientID).
		Where("status = ?", models.ProjectComplete).
		Order("updated_at DESC").
		Find(&out).Error

	return out, err
}
