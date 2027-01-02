package models

import "time"

const (
	RoleClient     = "client"
	RoleFreelancer = "freelancer"
)

func IsValidRole(role string) bool {
	return role == RoleClient || role == RoleFreelancer
}

type ProjectStatus string

const (
	ProjectDraft      ProjectStatus = "draft"
	ProjectSent       ProjectStatus = "sent"
	ProjectApproved   ProjectStatus = "approved"
	ProjectInProgress ProjectStatus = "in_progress"
	ProjectRevision   ProjectStatus = "revision_requested"
	ProjectComplete   ProjectStatus = "complete"
)

type MilestoneStatus string

const (
	MilestonePending     MilestoneStatus = "pending"
	MilestoneInReview    MilestoneStatus = "in_review"
	MilestoneInProgress  MilestoneStatus = "in_progress" // This only available if there is request changes -> Enter this status
	MilestoneAwaitingPay MilestoneStatus = "awaiting_payment"
	MilestonePaid        MilestoneStatus = "paid"
	MilestoneDelivered   MilestoneStatus = "delivered"
)

type DeliverableStatus string

const (
	DeliverableInReview         DeliverableStatus = "in_review"
	DeliverableApproved         DeliverableStatus = "approved"
	DeliverableChangesRequested DeliverableStatus = "changes_requested"
)

type PaymentStatus string

const (
	PaymentCreated  PaymentStatus = "created"
	PaymentApproved PaymentStatus = "approved"
	PaymentCaptured PaymentStatus = "captured"
	PaymentFailed   PaymentStatus = "failed"
)

type User struct {
	ID           uint      `gorm:"primaryKey" json:"id"`
	Email        string    `gorm:"uniqueIndex;not null" json:"email"`
	Name         string    `json:"name"`
	Role         string    `json:"role"`
	ShowPresence bool      `gorm:"not null;default:true" json:"showPresence"`
	PasswordHash string    `gorm:"not null" json:"-"`
	CreatedAt    time.Time `json:"createdAt"`
	UpdatedAt    time.Time `json:"updatedAt"`
}

type Project struct {
	ID              uint          `gorm:"primaryKey" json:"id"`
	ClientID        uint          `gorm:"index;not null" json:"clientId"`
	FreelancerName  string        `json:"freelancerName"`
	FreelancerEmail string        `json:"freelancerEmail"`
	FreelancerID    uint          `gorm:"index;not null" json:"freelancerId"`
	RawRequest      string        `gorm:"type:text" json:"rawRequest"`
	Title           string        `json:"title"`
	ScopeSummary    string        `gorm:"type:text" json:"scopeSummary"`
	EditRequestNote string        `gorm:"type:text" json:"editRequestNote"`
	Status          ProjectStatus `gorm:"type:varchar(32);default:draft" json:"status"`
	ShareToken      string        `gorm:"uniqueIndex" json:"shareToken"`
	Milestones      []Milestone   `json:"milestones,omitempty"`
	Reviews         []Review      `json:"reviews,omitempty"`
	CreatedAt       time.Time     `json:"createdAt"`
	UpdatedAt       time.Time     `json:"updatedAt"`
}

// Review is feedback left by one participant of a completed project for the
// other. Each participant can review once, so a project holds at most two
// reviews: client -> freelancer and freelancer -> client.
type Review struct {
	ID           uint      `gorm:"primaryKey" json:"id"`
	ProjectID    uint      `gorm:"not null;uniqueIndex:idx_review_project_reviewer,priority:1" json:"projectId"`
	ClientID     uint      `gorm:"index;not null" json:"clientId"`
	FreelancerID uint      `gorm:"index;not null" json:"freelancerId"`
	ReviewerID   uint      `gorm:"uniqueIndex:idx_review_project_reviewer,priority:2" json:"reviewerId"`
	ReviewerRole string    `gorm:"type:varchar(16)" json:"reviewerRole"`
	RevieweeID   uint      `gorm:"index" json:"revieweeId"`
	Rating       int       `json:"rating"`
	Comment      string    `gorm:"type:text" json:"comment"`
	Project      *Project  `gorm:"foreignKey:ProjectID" json:"-"`
	CreatedAt    time.Time `json:"createdAt"`
	UpdatedAt    time.Time `json:"updatedAt"`
}

type Milestone struct {
	ID                 uint            `gorm:"primaryKey" json:"id"`
	ProjectID          uint            `gorm:"index;not null" json:"projectId"`
	Order              int             `json:"order"`
	Title              string          `json:"title"`
	Deliverables       string          `gorm:"type:text" json:"deliverables"`
	AcceptanceCriteria string          `gorm:"type:text" json:"acceptanceCriteria"`
	AmountCents        int64           `json:"amountCents"`
	Currency           string          `gorm:"type:varchar(3);default:USD" json:"currency"`
	Status             MilestoneStatus `gorm:"type:varchar(32);default:pending" json:"status"`
	PaidAt             *time.Time      `json:"paidAt,omitempty"`
	CreatedAt          time.Time       `json:"createdAt"`
	UpdatedAt          time.Time       `json:"updatedAt"`
}

type Deliverable struct {
	ID          uint              `gorm:"primaryKey" json:"id"`
	ProjectID   uint              `gorm:"index;not null" json:"projectId"`
	MilestoneID uint              `gorm:"index;not null" json:"milestoneId"`
	Title       string            `json:"title"`
	Notes       string            `gorm:"type:text" json:"notes"`
	LinkURL     string            `gorm:"type:text" json:"linkUrl"`
	FileName    string            `json:"fileName"`
	FileSize    int64             `json:"fileSize"`
	StoragePath string            `json:"-"`
	MimeType    string            `json:"mimeType"`
	Status      DeliverableStatus `gorm:"type:varchar(32);default:in_review" json:"status"`
	ReviewNote  string            `gorm:"type:text" json:"reviewNote"`
	ReviewedAt  *time.Time        `json:"reviewedAt,omitempty"`
	SubmittedBy uint              `json:"submittedBy"`
	CreatedAt   time.Time         `json:"createdAt"`
	UpdatedAt   time.Time         `json:"updatedAt"`
}

type Payment struct {
	ID               uint          `gorm:"primaryKey" json:"id"`
	MilestoneID      uint          `gorm:"index;not null" json:"milestoneId"`
	PaymentIntentID  string        `gorm:"uniqueIndex" json:"paymentIntentId"`
	PaymentCaptureID string        `gorm:"index" json:"paymentCaptureId"`
	AmountCents      int64         `json:"amountCents"`
	Status           PaymentStatus `gorm:"type:varchar(32);default:created" json:"status"`
	RawJSON          string        `gorm:"type:text" json:"-"`
	CreatedAt        time.Time     `json:"createdAt"`
	UpdatedAt        time.Time     `json:"updatedAt"`
}

type WebhookEvent struct {
	ID             uint       `gorm:"primaryKey" json:"id"`
	PaymentEventID string     `gorm:"uniqueIndex;not null" json:"paymentEventId"`
	Type           string     `json:"type"`
	Verified       bool       `json:"verified"`
	ProcessedAt    *time.Time `json:"processedAt,omitempty"`
	RawJSON        string     `gorm:"type:text" json:"-"`
	CreatedAt      time.Time  `json:"createdAt"`
}

type Conversation struct {
	ID           uint      `gorm:"primaryKey" json:"id"`
	ClientID     uint      `gorm:"uniqueIndex:idx_conv_pair,priority:1;not null" json:"clientId"`
	FreelancerID uint      `gorm:"uniqueIndex:idx_conv_pair,priority:2;not null" json:"freelancerId"`
	CreatedAt    time.Time `json:"createdAt"`
	UpdatedAt    time.Time `json:"updatedAt"`
	Messages     []Message `json:"messages,omitempty"`
}

type Message struct {
	ID             uint       `gorm:"primaryKey" json:"id"`
	ConversationID uint       `gorm:"index;not null" json:"conversationId"`
	SenderID       uint       `gorm:"index;not null" json:"senderId"`
	Body           string     `gorm:"type:text" json:"body"`
	ReadAt         *time.Time `json:"readAt,omitempty"`
	CreatedAt      time.Time  `json:"createdAt"`
}
