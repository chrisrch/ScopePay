package config

import (
	"errors"
	"os"
	"strconv"
)

type Config struct {
	Port          string
	DevMode       bool
	DBDriver      string
	DBDSN         string
	PublicBaseURL string
	JWTSecret     string
	UploadDir     string
	MaxUploadMB   int64
	DemoSeed      bool
}

func Validate(cfg Config) error {

	if !cfg.DevMode && cfg.JWTSecret == "" {
		return errors.New("JWT_SECRET required when DEV_MODE=0")

	}

	return nil
}

func Load() Config {
	cfg := Config{
		Port:          env("PORT", "8080"),
		DevMode:       env("DEV_MODE", "1") == "1",
		DBDriver:      env("DB_DRIVER", "sqlite"),
		DBDSN:         env("DB_DSN", "scope_pay.db"),
		PublicBaseURL: env("PUBLIC_BASE_URL", "http://localhost:5173"),
		JWTSecret:     env("JWT_SECRET", ""),
		UploadDir:     env("UPLOAD_DIR", "uploads"),
		MaxUploadMB:   envInt("MAX_UPLOAD_MB", 25),
		DemoSeed:      env("DEMO_SEED", "0") == "1",
	}

	if err := Validate(cfg); err != nil {
		panic(err)
	}

	return cfg
}

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func envInt(key string, fallback int64) int64 {
	v := os.Getenv(key)
	if v == "" {
		return fallback
	}
	n, err := strconv.ParseInt(v, 10, 64)
	if err != nil || n <= 0 {
		return fallback
	}
	return n
}
