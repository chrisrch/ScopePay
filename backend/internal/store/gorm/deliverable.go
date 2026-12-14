package gorm

import (
	"context"
	"errors"

	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/models"
	"github.com/gadzz/scopepay/internal/store"
	pgorm "gorm.io/gorm"
)

type DeliverableStore struct {
	db *pgorm.DB
}

func NewDeliverableStore(db *pgorm.DB) *DeliverableStore {
	return &DeliverableStore{db: db}
}

var _ store.DeliverableStore = (*DeliverableStore)(nil)

func (s *DeliverableStore) Create(ctx context.Context, d *models.Deliverable) error {
	return s.db.WithContext(ctx).Create(d).Error
}

func (s *DeliverableStore) Update(ctx context.Context, d *models.Deliverable) error {
	return s.db.WithContext(ctx).Save(d).Error
}

func (s *DeliverableStore) Delete(ctx context.Context, id uint) error {
	return s.db.WithContext(ctx).Delete(&models.Deliverable{}, id).Error
}

func (s *DeliverableStore) GetByID(ctx context.Context, id uint) (*models.Deliverable, error) {
	var out models.Deliverable
	err := s.db.WithContext(ctx).First(&out, id).Error
	if err != nil {
		if errors.Is(err, pgorm.ErrRecordNotFound) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}
	return &out, nil
}

func (s *DeliverableStore) ListByProject(ctx context.Context, projectID uint) ([]models.Deliverable, error) {
	var out []models.Deliverable
	err := s.db.WithContext(ctx).Where("project_id = ?", projectID).Order("created_at desc").Find(&out).Error
	return out, err
}