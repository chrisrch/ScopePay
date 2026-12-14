package dto

import (
	"time"

	"github.com/gadzz/scopepay/internal/models"
)

type DeliverableResponse struct {
	ID          uint                    `json:"id"`
	ProjectID   uint                    `json:"projectId"`
	MilestoneID uint                    `json:"milestoneId"`
	Title       string                  `json:"title"`
	Notes       string                  `json:"notes"`
	LinkURL     string                  `json:"linkUrl"`
	FileName    string                  `json:"fileName"`
	FileSize    int64                   `json:"fileSize"`
	MimeType    string                  `json:"mimeType"`
	Status      models.DeliverableStatus `json:"status"`
	ReviewNote  string                  `json:"reviewNote"`
	ReviewedAt  *time.Time              `json:"reviewedAt,omitempty"`
	CreatedAt   time.Time               `json:"createdAt"`
}

func NewDeliverableResponse(d *models.Deliverable) DeliverableResponse {
	return DeliverableResponse{
		ID:          d.ID,
		ProjectID:   d.ProjectID,
		MilestoneID: d.MilestoneID,
		Title:       d.Title,
		Notes:       d.Notes,
		LinkURL:     d.LinkURL,
		FileName:    d.FileName,
		FileSize:    d.FileSize,
		MimeType:    d.MimeType,
		Status:      d.Status,
		ReviewNote:  d.ReviewNote,
		ReviewedAt:  d.ReviewedAt,
		CreatedAt:   d.CreatedAt,
	}
}

func NewDeliverableResponses(items []models.Deliverable) []DeliverableResponse {
	out := make([]DeliverableResponse, 0, len(items))
	for i := range items {
		out = append(out, NewDeliverableResponse(&items[i]))
	}
	return out
}

type ReviewDeliverableRequest struct {
	Note string `json:"note" binding:"max=2000"`
}