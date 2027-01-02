package dto

import "github.com/gadzz/scopepay/internal/models"

type ShareProjectResponse struct {
	ID              uint                  `json:"id"`
	Title           string                `json:"title"`
	FreelancerName  string                `json:"freelancerName"`
	ScopeSummary    string                `json:"scopeSummary"`
	Status          models.ProjectStatus  `json:"status"`
	ViewerRole      string                `json:"viewerRole"`
	Milestones      []models.Milestone    `json:"milestones"`
	Deliverables    []DeliverableResponse `json:"deliverables"`
	Reviews         []models.Review       `json:"reviews"`
	EditRequestNote string                `json:"editRequestNote"`
}

func NewShareProjectResponse(p *models.Project, role string, deliverables []models.Deliverable) ShareProjectResponse {
	ms := p.Milestones
	if ms == nil {
		ms = []models.Milestone{}
	}
	reviews := p.Reviews
	if reviews == nil {
		reviews = []models.Review{}
	}
	return ShareProjectResponse{
		ID:              p.ID,
		Title:           p.Title,
		FreelancerName:  p.FreelancerName,
		ScopeSummary:    p.ScopeSummary,
		Status:          p.Status,
		Milestones:      ms,
		Deliverables:    NewDeliverableResponses(deliverables),
		Reviews:         reviews,
		EditRequestNote: p.EditRequestNote,
		ViewerRole:      role,
	}
}

type RequestChangesRequest struct {
	Note string `json:"note" binding:"max=2000"`
}
