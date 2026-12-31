package gorm

import (
	"context"
	"errors"
	"time"

	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/models"
	"github.com/gadzz/scopepay/internal/store"
	pgorm "gorm.io/gorm"
)

type ChatStore struct {
	db *pgorm.DB
}

func NewChatStore(db *pgorm.DB) *ChatStore {
	return &ChatStore{db: db}
}

var _ store.ChatStore = (*ChatStore)(nil)

func (s *ChatStore) GetByID(ctx context.Context, id uint) (*models.Conversation, error) {
	var out models.Conversation
	err := s.db.WithContext(ctx).First(&out, id).Error
	if err != nil {
		if errors.Is(err, pgorm.ErrRecordNotFound) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}
	return &out, nil
}

func (s *ChatStore) FindOrCreatePair(ctx context.Context, clientID, freelancerID uint) (*models.Conversation, error) {
	var out models.Conversation
	err := s.db.WithContext(ctx).
		Where("client_id = ? AND freelancer_id = ?", clientID, freelancerID).
		First(&out).Error

	if err == nil {
		return &out, nil
	}
	if !errors.Is(err, pgorm.ErrRecordNotFound) {
		return nil, err
	}

	out = models.Conversation{ClientID: clientID, FreelancerID: freelancerID}
	if err := s.db.WithContext(ctx).Create(&out).Error; err != nil {
		if errors.Is(err, pgorm.ErrDuplicatedKey) {
			var existing models.Conversation
			if findErr := s.db.WithContext(ctx).
				Where("client_id = ? AND freelancer_id = ?", clientID, freelancerID).
				First(&existing).Error; findErr != nil {
				return nil, findErr
			}
			return &existing, nil
		}
		return nil, err
	}
	return &out, nil
}

func (s *ChatStore) ListForUser(ctx context.Context, userID uint) ([]models.Conversation, error) {
	var out []models.Conversation
	err := s.db.WithContext(ctx).
		Where("client_id = ? OR freelancer_id = ?", userID, userID).
		Order("updated_at DESC").
		Find(&out).Error
	return out, err
}

func (s *ChatStore) Touch(ctx context.Context, id uint) error {
	return s.db.WithContext(ctx).
		Model(&models.Conversation{}).
		Where("id = ?", id).
		Update("updated_at", time.Now()).Error
}
