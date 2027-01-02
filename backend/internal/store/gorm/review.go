package gorm

import (
	"context"
	"errors"

	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/models"
	"github.com/gadzz/scopepay/internal/store"
	pgorm "gorm.io/gorm"
)

type ReviewStore struct {
	db *pgorm.DB
}

func NewReviewStore(db *pgorm.DB) *ReviewStore {
	return &ReviewStore{db: db}
}

var _ store.ReviewStore = (*ReviewStore)(nil)

func (s *ReviewStore) Create(ctx context.Context, r *models.Review) error {
	err := s.db.WithContext(ctx).Create(r).Error

	if errors.Is(err, pgorm.ErrDuplicatedKey) {
		return httpx.ErrConflict
	}

	return err
}

func (s *ReviewStore) GetByProjectAndReviewer(ctx context.Context, projectID, reviewerID uint) (*models.Review, error) {
	var out models.Review

	err := s.db.WithContext(ctx).
		Where("project_id = ? AND reviewer_id = ?", projectID, reviewerID).
		First(&out).Error
	if err != nil {
		if errors.Is(err, pgorm.ErrRecordNotFound) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}

	return &out, nil
}

func (s *ReviewStore) ListByProject(ctx context.Context, projectID uint) ([]models.Review, error) {
	var out []models.Review

	err := s.db.WithContext(ctx).
		Where("project_id = ?", projectID).
		Order("created_at DESC").
		Find(&out).Error

	return out, err
}

func (s *ReviewStore) ListByRevieweeID(ctx context.Context, revieweeID uint) ([]models.Review, error) {
	var out []models.Review

	err := s.db.WithContext(ctx).
		Preload("Project").
		Where("reviewee_id = ?", revieweeID).
		Order("created_at DESC").
		Find(&out).Error

	return out, err
}

func (s *ReviewStore) StatsByRevieweeID(ctx context.Context, revieweeID uint) (int64, float64, error) {
	var count int64
	var avg float64

	db := s.db.WithContext(ctx).Model(&models.Review{}).Where("reviewee_id = ?", revieweeID)

	if err := db.Count(&count).Error; err != nil {
		return 0, 0, err
	}

	if count == 0 {
		return 0, 0, nil
	}

	if err := db.Select("COALESCE(AVG(rating), 0)").Scan(&avg).Error; err != nil {
		return 0, 0, err
	}

	return count, avg, nil
}
