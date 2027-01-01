package dto

import (
	"time"

	"github.com/gadzz/scopepay/internal/models"
)

type PaginationResponse struct {
	Page       int   `json:"page"`
	Limit      int   `json:"limit"`
	Total      int64 `json:"total"`
	TotalPages int64 `json:"totalPages"`
}

type UserSearchQuery struct {
	ID    string `form:"id"`
	Name  string `form:"name"`
	Page  int    `form:"page,default=1"`
	Limit int    `form:"limit,default=10"`
}

type ProjectSearchQuery struct {
	ID     string `form:"id"`
	UserID uint   `form:"userId"`
	Name   string `form:"name"`
	Page   int    `form:"page,default=1"`
	Limit  int    `form:"limit,default=10"`
}

type PaginatedResponse[T any] struct {
	Data       []T                `json:"data"`
	Pagination PaginationResponse `json:"pagination"`
}

type ProjectResponse struct {
	ID              uint                 `json:"id"`
	ClientID        uint                 `json:"clientId"`
	FreelancerName  string               `json:"freelancerName"`
	FreelancerEmail string               `json:"freelancerEmail"`
	Title           string               `json:"title"`
	RawRequest      string               `json:"rawRequest"`
	ScopeSummary    string               `json:"scopeSummary"`
	Status          models.ProjectStatus `json:"status"`
	CreatedAt       time.Time            `json:"createdAt"`
	UpdatedAt       time.Time            `json:"updatedAt"`
}

type SearchAllResponse struct {
	Users    PaginatedResponse[UserResponse]    `json:"users"`
	Projects PaginatedResponse[ProjectResponse] `json:"projects"`
}
