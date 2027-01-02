package seed

import (
	"context"
	"errors"
	"time"

	"github.com/gadzz/scopepay/internal/auth"
	"github.com/gadzz/scopepay/internal/models"
	"gorm.io/gorm"
)

const (
	DemoPassword    = "demo1234"
	ClientEmail     = "client@demo.scopepay.app"
	FreelancerEmail = "freelancer@demo.scopepay.app"
)

// Run creates the demo client, demo freelancer, and a handful of projects in
// different states so visitors can explore every feature without registering.
// It is idempotent: if the demo client already exists it does nothing.
func Run(ctx context.Context, db *gorm.DB) error {
	var existing int64
	if err := db.WithContext(ctx).Model(&models.User{}).Where("email = ?", ClientEmail).Count(&existing).Error; err != nil {
		return err
	}
	if existing > 0 {
		return nil
	}

	hash, err := auth.HashPassword(DemoPassword)
	if err != nil {
		return err
	}

	return db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		client := &models.User{
			Email:        ClientEmail,
			Name:         "Alex Morgan",
			Role:         models.RoleClient,
			PasswordHash: hash,
		}
		if err := tx.Create(client).Error; err != nil {
			if errors.Is(err, gorm.ErrDuplicatedKey) {
				return nil
			}
			return err
		}

		freelancer := &models.User{
			Email:        FreelancerEmail,
			Name:         "Jordan Lee",
			Role:         models.RoleFreelancer,
			PasswordHash: hash,
		}
		if err := tx.Create(freelancer).Error; err != nil {
			return err
		}

		now := time.Now()

		// 1. Completed project with approved deliverables and a 5-star review.
		brand := projectInput{
			token:     "demo-brand-identity",
			title:     "Brand identity & landing page",
			raw:       "We need a full brand refresh — logo, colour system, typography, and a marketing landing page that matches. Target launch in four weeks.",
			summary:   "Brand identity refresh (logo, palette, type scale) plus a responsive landing page with hero, features, pricing and footer.",
			status:    models.ProjectComplete,
			createdAt: now.AddDate(0, 0, -24),
			updatedAt: now.AddDate(0, 0, -6),
			milestones: []milestoneInput{
				{
					title: "Discovery & direction", deliverables: "Moodboard, two logo directions, colour palette",
					acceptance: "Client picks one direction", amount: 60000, status: models.MilestoneDelivered,
					deliverable: &deliverableInput{title: "Logo directions", link: "https://demo.scopepay.app/brand/logo-directions", note: "Direction 2 is perfect."},
				},
				{
					title: "Visual identity", deliverables: "Final logo files, typography scale, brand tokens",
					acceptance: "Logo and tokens approved", amount: 90000, status: models.MilestoneDelivered,
					deliverable: &deliverableInput{title: "Brand tokens & logo files", link: "https://demo.scopepay.app/brand/tokens", note: "Looks great, approved."},
				},
				{
					title: "Landing page build", deliverables: "Responsive landing page in staging",
					acceptance: "Matches approved design, passes mobile review", amount: 120000, status: models.MilestoneDelivered,
					deliverable: &deliverableInput{title: "Landing page preview", link: "https://demo.scopepay.app/brand/landing", note: "Shipped early, nice work."},
				},
			},
			review:       &reviewInput{rating: 5, comment: "Jordan turned a vague brief into a crisp brand and shipped the landing page a day early. Communication was excellent."},
			clientReview: &reviewInput{rating: 5, comment: "Alex gave a clear brief, approved each milestone quickly, and paid on time. A pleasure to work with."},
		}
		if err := createProject(tx, client, freelancer, brand); err != nil {
			return err
		}

		// 2. Another completed project with a 4-star review.
		onboarding := projectInput{
			token:     "demo-onboarding-flow",
			title:     "Mobile app onboarding flow",
			raw:       "Our fitness app loses users during sign-up. Redesign the onboarding screens and hand off Figma files.",
			summary:   "Five-screen onboarding redesign with copy, illustration guidance, and developer-ready Figma handoff.",
			status:    models.ProjectComplete,
			createdAt: now.AddDate(0, 0, -40),
			updatedAt: now.AddDate(0, 0, -18),
			milestones: []milestoneInput{
				{
					title: "UX audit & flows", deliverables: "Onboarding audit and revised user flows",
					acceptance: "Flows cover every sign-up step", amount: 45000, status: models.MilestoneDelivered,
					deliverable: &deliverableInput{title: "Onboarding audit", link: "https://demo.scopepay.app/onboarding/audit", note: "Approved."},
				},
				{
					title: "Hi-fi screens & handoff", deliverables: "Final Figma file with five screens",
					acceptance: "Developer-ready, all states included", amount: 75000, status: models.MilestoneDelivered,
					deliverable: &deliverableInput{title: "Final Figma handoff", link: "https://demo.scopepay.app/onboarding/figma", note: "Ready for dev."},
				},
			},
			review:       &reviewInput{rating: 4, comment: "Strong UX thinking and a clean handoff. A couple of copy rounds took longer than expected, but the final result was worth it."},
			clientReview: &reviewInput{rating: 5, comment: "Responsive and straightforward to work with. Feedback was specific and approvals came fast."},
		}
		if err := createProject(tx, client, freelancer, onboarding); err != nil {
			return err
		}

		// 3. In-progress project: one milestone approved, one awaiting client review.
		dashboard := projectInput{
			token:     "demo-dashboard-redesign",
			title:     "SaaS dashboard redesign",
			raw:       "Redesign the main analytics dashboard for our B2B SaaS. Keep the existing navigation, focus on clarity and empty states.",
			summary:   "Dashboard information hierarchy, chart components, empty/loading states and a responsive layout pass.",
			status:    models.ProjectInProgress,
			createdAt: now.AddDate(0, 0, -9),
			updatedAt: now.AddDate(0, 0, -1),
			milestones: []milestoneInput{
				{
					title: "Audit & layout proposal", deliverables: "Dashboard audit, wireframes, layout options",
					acceptance: "Client agrees on layout direction", amount: 70000, status: models.MilestoneDelivered,
					deliverable: &deliverableInput{title: "Dashboard audit & wireframes", link: "https://demo.scopepay.app/dashboard/audit", note: "Layout B approved."},
				},
				{
					title: "Hi-fi dashboard screens", deliverables: "Final desktop and mobile dashboard screens",
					acceptance: "Covers charts, filters, empty and loading states", amount: 110000, status: models.MilestoneInReview,
					deliverable: &deliverableInput{title: "Dashboard v1 screens", link: "https://demo.scopepay.app/dashboard/screens", note: ""},
				},
			},
		}
		if err := createProject(tx, client, freelancer, dashboard); err != nil {
			return err
		}

		// 4. Sent proposal waiting for the freelancer to approve or request changes.
		copyRefresh := projectInput{
			token:     "demo-copy-refresh",
			title:     "Marketing site copy refresh",
			raw:       "Rewrite the homepage and pricing page copy. Tone should be confident, plain and short.",
			summary:   "Homepage, features and pricing copy with a short style guide for future edits.",
			status:    models.ProjectSent,
			createdAt: now.AddDate(0, 0, -3),
			updatedAt: now.AddDate(0, 0, -2),
			milestones: []milestoneInput{
				{title: "Messaging workshop & outline", deliverables: "Page outlines and key messages", acceptance: "Outline signed off", amount: 40000, status: models.MilestonePending},
				{title: "Final copy & style guide", deliverables: "Final page copy and tone-of-voice guide", acceptance: "Copy ready to publish", amount: 60000, status: models.MilestonePending},
			},
		}
		if err := createProject(tx, client, freelancer, copyRefresh); err != nil {
			return err
		}

		// 5. Revision requested: client asked for changes before approving.
		pitchDeck := projectInput{
			token:     "demo-pitch-deck",
			title:     "Pitch deck design",
			raw:       "Design a 12-slide investor pitch deck for our seed round. Content is already written.",
			summary:   "Twelve-slide investor pitch deck with a consistent visual system.",
			status:    models.ProjectRevision,
			note:      "Could we swap the second slide to focus on market size? The palette also feels a bit too dark.",
			createdAt: now.AddDate(0, 0, -5),
			updatedAt: now.AddDate(0, 0, -1),
			milestones: []milestoneInput{
				{title: "Deck design — first pass", deliverables: "All 12 slides designed", acceptance: "Content matches the brief", amount: 80000, status: models.MilestonePending},
			},
		}
		if err := createProject(tx, client, freelancer, pitchDeck); err != nil {
			return err
		}

		// 6. Draft the client can still edit and send.
		emailSystem := projectInput{
			token:     "demo-email-templates",
			title:     "Email template system",
			raw:       "Build five responsive email templates (welcome, receipt, milestone, reminder, win-back) using our brand.",
			summary:   "Five responsive email templates with reusable components.",
			status:    models.ProjectDraft,
			createdAt: now.AddDate(0, 0, -1),
			updatedAt: now.AddDate(0, 0, -1),
			milestones: []milestoneInput{
				{title: "Template designs", deliverables: "Five email templates and a component sheet", acceptance: "Templates render on desktop and mobile", amount: 50000, status: models.MilestonePending},
			},
		}
		if err := createProject(tx, client, freelancer, emailSystem); err != nil {
			return err
		}

		return nil
	})
}

type deliverableInput struct {
	title string
	link  string
	note  string
}

type milestoneInput struct {
	title        string
	deliverables string
	acceptance   string
	amount       int64
	status       models.MilestoneStatus
	deliverable  *deliverableInput
}

type reviewInput struct {
	rating  int
	comment string
}

type projectInput struct {
	token        string
	title        string
	raw          string
	summary      string
	status       models.ProjectStatus
	note         string
	createdAt    time.Time
	updatedAt    time.Time
	milestones   []milestoneInput
	review       *reviewInput
	clientReview *reviewInput
}

func createProject(tx *gorm.DB, client, freelancer *models.User, in projectInput) error {
	p := &models.Project{
		ClientID:        client.ID,
		FreelancerID:    freelancer.ID,
		FreelancerName:  freelancer.Name,
		FreelancerEmail: freelancer.Email,
		RawRequest:      in.raw,
		Title:           in.title,
		ScopeSummary:    in.summary,
		EditRequestNote: in.note,
		Status:          in.status,
		ShareToken:      in.token,
		CreatedAt:       in.createdAt,
		UpdatedAt:       in.updatedAt,
	}
	if err := tx.Create(p).Error; err != nil {
		return err
	}

	for i, m := range in.milestones {
		status := m.status
		if status == "" {
			status = models.MilestonePending
		}
		ms := &models.Milestone{
			ProjectID:          p.ID,
			Order:              i,
			Title:              m.title,
			Deliverables:       m.deliverables,
			AcceptanceCriteria: m.acceptance,
			AmountCents:        m.amount,
			Currency:           "USD",
			Status:             status,
			CreatedAt:          in.createdAt,
			UpdatedAt:          in.updatedAt,
		}
		if status == models.MilestoneDelivered {
			paidAt := in.updatedAt
			ms.PaidAt = &paidAt
		}
		if err := tx.Create(ms).Error; err != nil {
			return err
		}

		if m.deliverable == nil {
			continue
		}

		dStatus := models.DeliverableInReview
		var reviewedAt *time.Time
		reviewNote := ""
		if status == models.MilestoneDelivered {
			dStatus = models.DeliverableApproved
			t := in.updatedAt
			reviewedAt = &t
			reviewNote = m.deliverable.note
		}
		submittedAt := in.createdAt.Add(time.Hour)
		if submittedAt.After(in.updatedAt) {
			submittedAt = in.updatedAt
		}
		d := &models.Deliverable{
			ProjectID:   p.ID,
			MilestoneID: ms.ID,
			Title:       m.deliverable.title,
			LinkURL:     m.deliverable.link,
			Status:      dStatus,
			ReviewNote:  reviewNote,
			ReviewedAt:  reviewedAt,
			SubmittedBy: freelancer.ID,
			CreatedAt:   submittedAt,
			UpdatedAt:   in.updatedAt,
		}
		if err := tx.Create(d).Error; err != nil {
			return err
		}
	}

	if in.review != nil {
		r := &models.Review{
			ProjectID:    p.ID,
			ClientID:     client.ID,
			FreelancerID: freelancer.ID,
			ReviewerID:   client.ID,
			ReviewerRole: models.RoleClient,
			RevieweeID:   freelancer.ID,
			Rating:       in.review.rating,
			Comment:      in.review.comment,
			CreatedAt:    in.updatedAt.Add(time.Hour),
			UpdatedAt:    in.updatedAt.Add(time.Hour),
		}
		if err := tx.Create(r).Error; err != nil {
			return err
		}
	}

	if in.clientReview != nil {
		r := &models.Review{
			ProjectID:    p.ID,
			ClientID:     client.ID,
			FreelancerID: freelancer.ID,
			ReviewerID:   freelancer.ID,
			ReviewerRole: models.RoleFreelancer,
			RevieweeID:   client.ID,
			Rating:       in.clientReview.rating,
			Comment:      in.clientReview.comment,
			CreatedAt:    in.updatedAt.Add(2 * time.Hour),
			UpdatedAt:    in.updatedAt.Add(2 * time.Hour),
		}
		if err := tx.Create(r).Error; err != nil {
			return err
		}
	}

	return nil
}
