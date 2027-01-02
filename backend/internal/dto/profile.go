package dto

import "time"

type ProfileStats struct {
	CompletedProjects int     `json:"completedProjects"`
	ReviewCount       int     `json:"reviewCount"`
	AvgRating         float64 `json:"avgRating"`
}

type PortfolioProjectResponse struct {
	ID               uint      `json:"id"`
	Title            string    `json:"title"`
	ScopeSummary     string    `json:"scopeSummary"`
	CompletedAt      time.Time `json:"completedAt"`
	MilestoneCount   int       `json:"milestoneCount"`
	TotalAmountCents int64     `json:"totalAmountCents"`
	Currency         string    `json:"currency"`
	ClientName       string    `json:"clientName,omitempty"`
	FreelancerName   string    `json:"freelancerName,omitempty"`
}

type ReviewResponse struct {
	ID           uint      `json:"id"`
	ProjectID    uint      `json:"projectId"`
	ProjectTitle string    `json:"projectTitle"`
	ReviewerID   uint      `json:"reviewerId"`
	ReviewerName string    `json:"reviewerName"`
	ReviewerRole string    `json:"reviewerRole"`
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
