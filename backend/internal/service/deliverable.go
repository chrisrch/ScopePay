package service

import (
	"context"
	"strings"
	"time"

	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/models"
	"github.com/gadzz/scopepay/internal/store"
)

// SubmitDeliverableInput is what the freelancer sends when submitting work.
// FileName/StoragePath/FileSize/MimeType are filled by the handler after it
// has saved an optional upload to disk.
type SubmitDeliverableInput struct {
	MilestoneID uint
	Title       string
	Notes       string
	LinkURL     string
	FileName    string
	StoragePath string
	FileSize    int64
	MimeType    string
}

type DeliverableService struct {
	projects     store.ProjectStore
	milestones   store.MilestoneStore
	deliverables store.DeliverableStore
	users        store.UserStore
}

func NewDeliverableService(
	deliverables store.DeliverableStore,
	projects store.ProjectStore,
	milestones store.MilestoneStore,
	users store.UserStore,
) *DeliverableService {
	return &DeliverableService{
		projects:     projects,
		milestones:   milestones,
		deliverables: deliverables,
		users:        users,
	}
}

// access loads the project and returns the caller's role. ErrForbidden when the
// caller is neither the freelancer who owns the project nor its client.
func (s *DeliverableService) access(ctx context.Context, userID, projectID uint) (*models.Project, string, error) {
	p, err := s.projects.GetByID(ctx, projectID)
	if err != nil {
		return nil, "", err
	}
	role, err := roleForProject(ctx, p, userID, s.users)
	if err != nil {
		return nil, "", err
	}
	return p, role, nil
}

func roleForProject(ctx context.Context, p *models.Project, userID uint, users store.UserStore) (string, error) {
	if p.ClientID == userID {
		return RoleClient, nil
	}
	u, err := users.GetByID(ctx, userID)
	if err != nil {
		return "", err
	}
	if strings.EqualFold(u.Email, p.FreelancerEmail) {
		return RoleFreelancer, nil
	}
	return "", httpx.ErrForbidden
}

func (s *DeliverableService) List(ctx context.Context, userID, projectID uint) ([]models.Deliverable, string, error) {
	_, role, err := s.access(ctx, userID, projectID)
	if err != nil {
		return nil, "", err
	}
	items, err := s.ListAs(ctx, projectID)
	if err != nil {
		return nil, "", err
	}
	return items, role, nil
}

// ListAs loads a project's deliverables without an access check; callers must
// have already resolved and verified the viewer's role.
func (s *DeliverableService) ListAs(ctx context.Context, projectID uint) ([]models.Deliverable, error) {
	return s.deliverables.ListByProject(ctx, projectID)
}

func (s *DeliverableService) Get(ctx context.Context, userID, projectID, deliverableID uint) (*models.Deliverable, error) {
	if _, _, err := s.access(ctx, userID, projectID); err != nil {
		return nil, err
	}
	d, err := s.deliverables.GetByID(ctx, deliverableID)
	if err != nil {
		return nil, err
	}
	if d.ProjectID != projectID {
		return nil, httpx.ErrNotFound
	}
	return d, nil
}

func (s *DeliverableService) Submit(ctx context.Context, userID, projectID uint, in SubmitDeliverableInput) (*models.Deliverable, error) {
	p, role, err := s.access(ctx, userID, projectID)
	if err != nil {
		return nil, err
	}
	if role != RoleFreelancer {
		return nil, httpx.NewForbiddenError("only the freelancer can submit deliverables")
	}
	if in.Title == "" {
		return nil, httpx.NewValidationError(map[string]string{"title": "title is required"})
	}
	if in.LinkURL == "" && in.StoragePath == "" {
		return nil, httpx.NewValidationError(map[string]string{"file": "attach a file or add a link"})
	}

	switch p.Status {
	case models.ProjectApproved, models.ProjectInProgress:
		// ok
	case models.ProjectComplete:
		return nil, httpx.NewStateError("this project is complete; every milestone has been approved")
	default:
		return nil, httpx.NewStateError("deliverables can only be submitted after the client approves the proposal")
	}

	m, err := s.milestones.GetByID(ctx, in.MilestoneID)
	if err != nil {
		return nil, err
	}
	if m.ProjectID != projectID {
		return nil, httpx.ErrNotFound
	}
	if m.Status == models.MilestoneDelivered {
		return nil, httpx.NewStateError("this milestone is already approved and paid")
	}
	if m.Status == models.MilestoneInReview {
		return nil, httpx.NewStateError("this milestone is still on review")
	}

	d := &models.Deliverable{
		ProjectID:   projectID,
		MilestoneID: m.ID,
		Title:       in.Title,
		Notes:       in.Notes,
		LinkURL:     in.LinkURL,
		FileName:    in.FileName,
		FileSize:    in.FileSize,
		StoragePath: in.StoragePath,
		MimeType:    in.MimeType,
		Status:      models.DeliverableInReview,
		SubmittedBy: userID,
	}

	if err := s.deliverables.Create(ctx, d); err != nil {
		return nil, err
	}

	// Submission puts the milestone up for review and moves an approved project
	// into active work.
	m.Status = models.MilestoneInReview
	if err := s.milestones.Update(ctx, m); err != nil {
		return nil, err
	}
	if p.Status == models.ProjectApproved {
		p.Status = models.ProjectInProgress
		if err := s.projects.Update(ctx, p); err != nil {
			return nil, err
		}
	}

	return d, nil
}

// Review lets the client approve or send work back. Approving marks the
// milestone delivered; sending back returns it to pending so it can be resubmitted.
func (s *DeliverableService) Review(ctx context.Context, userID, projectID, deliverableID uint, approve bool, note string) (*models.Deliverable, error) {
	p, role, err := s.access(ctx, userID, projectID)
	if err != nil {
		return nil, err
	}
	return s.review(ctx, p, role, deliverableID, approve, note)
}

func (s *DeliverableService) review(ctx context.Context, p *models.Project, role string, deliverableID uint, approve bool, note string) (*models.Deliverable, error) {
	if role != RoleClient {
		return nil, httpx.NewForbiddenError("only the client can review deliverables")
	}

	d, err := s.deliverables.GetByID(ctx, deliverableID)
	if err != nil {
		return nil, err
	}
	if d.ProjectID != p.ID {
		return nil, httpx.ErrNotFound
	}

	switch d.Status {
	case models.DeliverableInReview:
		// ok
	case models.DeliverableApproved:
		if approve {
			return d, nil
		}
		return nil, httpx.NewStateError("approved work can no longer be sent back")
	default:
		return nil, httpx.NewStateError("this deliverable is not awaiting review")
	}

	now := time.Now()
	d.ReviewedAt = &now
	d.ReviewNote = note
	revision := false

	if approve {
		d.Status = models.DeliverableApproved
	} else {
		if note == "" {
			return nil, httpx.NewValidationError(map[string]string{"note": "explain what needs to change"})
		}
		d.Status = models.DeliverableChangesRequested
		revision = true
	}

	if err := s.deliverables.Update(ctx, d); err != nil {
		return nil, err
	}

	m, err := s.milestones.GetByID(ctx, d.MilestoneID)
	if err != nil {
		return nil, err
	}

	if approve {
		m.Status = models.MilestoneDelivered
	} else if revision {
		m.Status = models.MilestoneInProgress
	}
	if err := s.milestones.Update(ctx, m); err != nil {
		return nil, err
	}

	if approve {
		if done, err := s.allApproved(ctx, p.ID); err == nil && done {
			p.Status = models.ProjectComplete
			if err := s.projects.Update(ctx, p); err != nil {
				return nil, err
			}
		}
	}

	return d, nil
}

// allApproved reports whether every milestone on the project has been delivered.
func (s *DeliverableService) allApproved(ctx context.Context, projectID uint) (bool, error) {
	ms, err := s.milestones.ListByProject(ctx, projectID)
	if err != nil {
		return false, err
	}
	if len(ms) == 0 {
		return false, nil
	}
	for _, m := range ms {
		if m.Status != models.MilestoneDelivered {
			return false, nil
		}
	}
	return true, nil
}
