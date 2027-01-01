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

type UserStore struct {
	db *pgorm.DB
}

func NewUserStore(db *pgorm.DB) *UserStore {
	return &UserStore{db: db}
}

var _ store.UserStore = (*UserStore)(nil)

func (s *UserStore) Create(ctx context.Context, u *models.User) error {

	err := s.db.WithContext(ctx).Create(u).Error

	if errors.Is(err, pgorm.ErrDuplicatedKey) {
		return httpx.ErrConflict
	}

	return err
}

func (s *UserStore) GetByEmail(ctx context.Context, email string) (*models.User, error) {
	var out models.User

	err := s.db.WithContext(ctx).Where("email = ?", email).First(&out).Error

	if err != nil {
		if errors.Is(err, pgorm.ErrRecordNotFound) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}

	return &out, nil
}

func (s *UserStore) GetByID(ctx context.Context, id uint) (*models.User, error) {
	var out models.User

	err := s.db.WithContext(ctx).First(&out, id).Error

	if err != nil {
		if errors.Is(err, pgorm.ErrRecordNotFound) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}

	return &out, nil
}

func (s *UserStore) GetByName(ctx context.Context, role, name string) ([]models.User, error) {
	var out []models.User
	err := s.db.WithContext(ctx).Where("role = ?", role).Where("LOWER(TRIM(name)) = LOWER(TRIM(?))", name).Find(&out).Error
	if err != nil {
		if errors.Is(err, pgorm.ErrRecordNotFound) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}

	return out, nil
}

func (s *UserStore) GetByIDRole(ctx context.Context, role string, id uint) (*models.User, error) {
	var out models.User
	err := s.db.WithContext(ctx).Where("role = ?", role).Where("id = ?", id).First(&out).Error
	if err != nil {
		if errors.Is(err, pgorm.ErrRecordNotFound) {
			return nil, httpx.ErrNotFound
		}
		return nil, err
	}

	return &out, nil
}

func (s *UserStore) UpdatePresence(ctx context.Context, userID uint, show bool) error {
	res := s.db.WithContext(ctx).
		Model(&models.User{}).
		Where("id = ?", userID).
		Update("show_presence", show)
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return httpx.ErrNotFound
	}
	return nil
}

func (r *UserStore) SearchUsers(ctx context.Context, query dto.UserSearchQuery) ([]models.User, int64, error) {

	var users []models.User
	var total int64

	db := r.db.WithContext(ctx).Model(&models.User{})

	if query.ID != "" {
		db = db.Where("id = ?", query.ID)
	}

	if query.Name != "" {
		db = db.Where("LOWER(name) LIKE ?", "%"+strings.ToLower(strings.TrimSpace(query.Name))+"%")
	}

	if err := db.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (query.Page - 1) * query.Limit

	if err := db.Order("name ASC").Limit(query.Limit).Offset(offset).Find(&users).Error; err != nil {
		return nil, 0, err
	}
	return users, total, nil
}
