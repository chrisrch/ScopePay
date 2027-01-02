package db

import (
	"fmt"

	"github.com/gadzz/scopepay/internal/config"
	"github.com/gadzz/scopepay/internal/models"
	"gorm.io/driver/postgres"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

func Open(cfg config.Config) (*gorm.DB, error) {
	var dialector gorm.Dialector
	switch cfg.DBDriver {
	case "sqlite":
		dialector = sqlite.Open(cfg.DBDSN)
	case "postgres":
		dialector = postgres.Open(cfg.DBDSN)
	default:
		return nil, fmt.Errorf("unsupported DB_DRIVER %q", cfg.DBDriver)
	}

	gdb, err := gorm.Open(dialector, &gorm.Config{TranslateError: true})
	if err != nil {
		return nil, err
	}
	return gdb, nil
}

func Migrate(gdb *gorm.DB) error {
	if err := gdb.AutoMigrate(
		&models.User{},
		&models.Project{},
		&models.Milestone{},
		&models.Deliverable{},
		&models.Review{},
		&models.Payment{},
		&models.WebhookEvent{},
		&models.Conversation{},
		&models.Message{},
	); err != nil {
		return err
	}
	return migrateReviewV2(gdb)
}

// migrateReviewV2 upgrades the old single-review-per-project table to the
// bidirectional model (one review per reviewer per project):
//   - backfill reviewer_id / reviewer_role / reviewee_id from the old columns
//   - drop the old unique index on project_id
func migrateReviewV2(gdb *gorm.DB) error {
	m := gdb.Migrator()
	if !m.HasTable(&models.Review{}) {
		return nil
	}

	// Rows from the old schema have no reviewer_role. If the same project
	// already has a properly attributed review, the legacy row is a stale
	// duplicate: remove it. Otherwise it was a client review, backfill it.
	if err := gdb.Exec(
		`DELETE FROM reviews
		 WHERE (reviewer_role IS NULL OR reviewer_role = '')
		   AND EXISTS (
		     SELECT 1 FROM reviews r2
		     WHERE r2.project_id = reviews.project_id
		       AND r2.reviewer_role IN ('client', 'freelancer')
		   )`,
	).Error; err != nil {
		return err
	}

	if err := gdb.Exec(
		`UPDATE reviews
		 SET reviewer_id = client_id, reviewer_role = 'client', reviewee_id = freelancer_id
		 WHERE reviewer_role IS NULL OR reviewer_role = '' OR reviewer_id = 0`,
	).Error; err != nil {
		return err
	}

	if m.HasIndex(&models.Review{}, "idx_reviews_project_id") {
		if err := m.DropIndex(&models.Review{}, "idx_reviews_project_id"); err != nil {
			return err
		}
	}
	return nil
}
