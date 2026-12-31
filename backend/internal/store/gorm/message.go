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

type MessageStore struct {
	db *pgorm.DB
}

func NewMessageStore(db *pgorm.DB) *MessageStore {
	return &MessageStore{db: db}
}

var _ store.MessageStore = (*MessageStore)(nil)

func (s *MessageStore) Create(ctx context.Context, p *models.Message) error {
	return s.db.WithContext(ctx).Create(p).Error
}

func (s *MessageStore) ListByConversation(ctx context.Context, convId, beforeId, limit uint) ([]models.Message, error) {
	var messages []models.Message

	query := s.db.WithContext(ctx).Where("conversation_id = ?", convId)
	if beforeId > 0 {
		query = query.Where("id < ?", beforeId)
	}

	err := query.Order("id DESC").Limit(int(limit)).Find(&messages).Error
	if err != nil {
		return nil, err
	}
	return messages, nil
}

func (s *MessageStore) MarkRead(ctx context.Context, convId, readerId uint) error {
	return s.db.WithContext(ctx).
		Model(&models.Message{}).
		Where("conversation_id = ? AND sender_id != ? AND read_at IS NULL", convId, readerId).
		Update("read_at", time.Now()).
		Error
}

func (s *MessageStore) UnreadCounts(ctx context.Context, userId uint) (int64, error) {
	var num int64
	err := s.db.WithContext(ctx).
		Model(&models.Message{}).
		Where("sender_id != ?", userId).
		Where("read_at IS NULL").
		Where("conversation_id IN (?)",
			s.db.Model(&models.Conversation{}).
				Select("id").
				Where("client_id = ? OR freelancer_id = ?", userId, userId),
		).
		Count(&num).Error
	return num, err
}

func (s *MessageStore) UnreadCountByConversation(ctx context.Context, userId, convId uint) (int64, error) {
	var num int64
	err := s.db.WithContext(ctx).
		Model(&models.Message{}).
		Where("conversation_id = ? AND sender_id != ? AND read_at IS NULL", convId, userId).
		Count(&num).Error
	return num, err
}

func (s *MessageStore) LastMessage(ctx context.Context, convId uint) (*models.Message, error) {
	var out models.Message
	err := s.db.WithContext(ctx).
		Where("conversation_id = ?", convId).
		Order("id DESC").
		First(&out).Error
	if err != nil {
		if errors.Is(err, pgorm.ErrRecordNotFound) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}
	return &out, nil
}
