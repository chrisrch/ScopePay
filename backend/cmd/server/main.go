package main

import (
	"context"
	"log"

	"github.com/gadzz/scopepay/internal/config"
	"github.com/gadzz/scopepay/internal/db"
	"github.com/gadzz/scopepay/internal/router"
	"github.com/gadzz/scopepay/internal/seed"
)

func main() {
	cfg := config.Load()

	database, err := db.Open(cfg)
	if err != nil {
		log.Fatalf("db: %v", err)
	}
	if err := db.Migrate(database); err != nil {
		log.Fatalf("migrate: %v", err)
	}

	if cfg.DemoSeed {
		if err := seed.Run(context.Background(), database); err != nil {
			log.Fatalf("seed: %v", err)
		}
		log.Printf("demo data ready")
	}

	r := router.New(cfg, database)

	log.Printf("listening on :%s (db=%s)", cfg.Port, cfg.DBDriver)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatalf("server: %v", err)
	}
}
