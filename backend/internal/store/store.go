package store

import (
	"context"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/models"
)

type ProjectStore interface {
	Create(ctx context.Context, p *models.Project) error
	ListByClient(ctx context.Context, clientID uint) ([]models.Project, error)
	ListByFreelancerID(ctx context.Context, freelancerID uint) ([]models.Project, error)
	GetByID(ctx context.Context, id uint) (*models.Project, error)
	Update(ctx context.Context, p *models.Project) error
	GetByShareToken(ctx context.Context, token string) (*models.Project, error)
	SearchProjects(ctx context.Context, query dto.ProjectSearchQuery) ([]models.Project, int64, error)
	ListCompletedByFreelancer(ctx context.Context, freelancerID uint) ([]models.Project, error)
	ListCompletedByClient(ctx context.Context, clientID uint) ([]models.Project, error)
}

type UserStore interface {
	Create(ctx context.Context, u *models.User) error
	GetByEmail(ctx context.Context, email string) (*models.User, error)
	GetByID(ctx context.Context, id uint) (*models.User, error)
	GetByName(ctx context.Context, role, name string) ([]models.User, error)
	GetByIDRole(ctx context.Context, role string, id uint) (*models.User, error)
	SearchUsers(ctx context.Context, query dto.UserSearchQuery) ([]models.User, int64, error)
	UpdatePresence(ctx context.Context, userID uint, show bool) error
}

type ReviewStore interface {
	Create(ctx context.Context, r *models.Review) error
	GetByProjectAndReviewer(ctx context.Context, projectID, reviewerID uint) (*models.Review, error)
	ListByProject(ctx context.Context, projectID uint) ([]models.Review, error)
	ListByRevieweeID(ctx context.Context, revieweeID uint) ([]models.Review, error)
	StatsByRevieweeID(ctx context.Context, revieweeID uint) (int64, float64, error)
}

type MilestoneStore interface {
	Create(ctx context.Context, m *models.Milestone) error
	Update(ctx context.Context, m *models.Milestone) error
	Delete(ctx context.Context, id uint) error
	GetByID(ctx context.Context, id uint) (*models.Milestone, error)
	GetDeliverables(ctx context.Context, id uint) ([]models.Deliverable, error)
	ListByProject(ctx context.Context, projectID uint) ([]models.Milestone, error)
}

type DeliverableStore interface {
	Create(ctx context.Context, d *models.Deliverable) error
	Update(ctx context.Context, d *models.Deliverable) error
	Delete(ctx context.Context, id uint) error
	GetByID(ctx context.Context, id uint) (*models.Deliverable, error)
	ListByProject(ctx context.Context, projectID uint) ([]models.Deliverable, error)
}

type ChatStore interface {
	GetByID(ctx context.Context, id uint) (*models.Conversation, error)
	FindOrCreatePair(ctx context.Context, clientID, freelancerID uint) (*models.Conversation, error)
	ListForUser(ctx context.Context, userID uint) ([]models.Conversation, error)
	Touch(ctx context.Context, id uint) error
}

type MessageStore interface {
	Create(ctx context.Context, p *models.Message) error
	ListByConversation(ctx context.Context, convId, beforeId, limit uint) ([]models.Message, error)
	MarkRead(ctx context.Context, convId, readerId uint) error
	UnreadCounts(ctx context.Context, userId uint) (int64, error)
	UnreadCountByConversation(ctx context.Context, userId, convId uint) (int64, error)
	LastMessage(ctx context.Context, convId uint) (*models.Message, error)
}

type TicketStore interface {
	Generate(ctx context.Context, ticket dto.ChatTicket) (string, error)
	Consume(ctx context.Context, ticket string) (*dto.ChatTicket, error)
}
