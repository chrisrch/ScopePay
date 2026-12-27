package dto

import "time"

type ProfileStats struct {
	CompletedProjects int     `json:"completedProjects"`
	ReviewCount       int     `json:"reviewCount"`
	AvgRating         float64 `json:"avgRating"`
}

type PortfolioProjectResponse struct {
	ID             uint      `json:"id"`
	Title          string    `json:"title"`
	ScopeSummary   string    `json:"scopeSummary"`
	CompletedAt    time.Time `json:"completedAt"`
	MilestoneCount int       `json:"milestoneCount"`
	ClientName     string    `json:"clientName"`
}

type ReviewResponse struct {
	ID           uint      `json:"id"`
	ProjectID    uint      `json:"projectId"`
	ProjectTitle string    `json:"projectTitle"`
	ClientName   string    `json:"clientName"`
	Rating       int       `json:"rating"`
	Comment      string    `json:"comment"`
	CreatedAt    time.Time `json:"createdAt"`
}

type UserProfileResponse struct {
	ID                uint                       `json:"id"`
	Name              string                     `json:"name"`
	Email             string                     `json:"email"`
	Role              string                     `json:"role"`
	CreatedAt         time.Time                  `json:"createdAt"`
	Stats             ProfileStats               `json:"stats"`
	CompletedProjects []PortfolioProjectResponse `json:"completedProjects"`
	Reviews           []ReviewResponse           `json:"reviews"`
}

type CreateReviewRequest struct {
	Rating  int    `json:"rating"  binding:"required,min=1,max=5"`
	Comment string `json:"comment" binding:"max=2000"`
}
