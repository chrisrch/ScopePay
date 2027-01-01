package router

import (
	"net/http"
	"os"
	"time"

	"github.com/gadzz/scopepay/internal/auth"
	"github.com/gadzz/scopepay/internal/config"
	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/ws"
	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"github.com/gadzz/scopepay/internal/handlers"
	"github.com/gadzz/scopepay/internal/service"
	gormstore "github.com/gadzz/scopepay/internal/store/gorm"
)

func New(cfg config.Config, database *gorm.DB) *gin.Engine {
	r := gin.New()

	// Middleware setup
	r.Use(httpx.RequestID(), gin.Logger(), httpx.Recovery())

	// Databse for project setup

	userStore := gormstore.NewUserStore(database)
	authSvc := service.NewAuthService(userStore, cfg.JWTSecret)
	authHandler := handlers.NewAuthHandler(authSvc)

	userSvc := service.NewUserService(userStore)
	userHandler := handlers.NewUserHandler(userSvc)

	origins := []string{"http://localhost:5173"}
	if v := os.Getenv("CORS_ORIGINS"); v != "" {
		origins = []string{}
		for _, o := range splitAndTrim(v) {
			origins = append(origins, o)
		}
	}

	chatStore := gormstore.NewChatStore(database)
	messageStore := gormstore.NewMessageStore(database)
	ticketStore := gormstore.NewTicketStore()
	hub := ws.NewHub()
	chatSvc := service.NewChatService(userStore, messageStore, chatStore, ticketStore, hub)
	chatHandler := handlers.NewChatHandler(chatSvc, hub, ws.NewUpgrader(origins))

	projectStore := gormstore.NewProjectStore(database)
	projectSvc := service.NewProjectService(projectStore, userStore)
	projectHandler := handlers.NewProjectHandler(projectSvc, cfg.PublicBaseURL)

	milestoneStore := gormstore.NewMilestoneStore(database)
	milestoneSvc := service.NewMilestoneService(milestoneStore, projectStore)
	milestoneHandler := handlers.NewMilestoneHandler(milestoneSvc)

	shareSvc := service.NewShareService(projectStore, userStore)

	deliverableStore := gormstore.NewDeliverableStore(database)
	deliverableSvc := service.NewDeliverableService(deliverableStore, projectStore, milestoneStore, userStore)
	deliverableHandler := handlers.NewDeliverableHandler(deliverableSvc, cfg.UploadDir, cfg.MaxUploadMB)

	shareHandler := handlers.NewShareHandler(shareSvc, deliverableSvc)

	searchSvc := service.NewSearchService(userStore, projectStore)
	searchHandler := handlers.NewSearchHandler(searchSvc)

	reviewStore := gormstore.NewReviewStore(database)
	profileSvc := service.NewProfileService(userStore, projectStore, reviewStore)
	profileHandler := handlers.NewProfileHandler(profileSvc)

	r.Use(cors.New(cors.Config{
		AllowOrigins:     origins,
		AllowMethods:     []string{"GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Authorization"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status": "ok",
			"db":     cfg.DBDriver,
		})
	})

	// Project Endpoint
	projects := r.Group("/projects", auth.RequireAuth(cfg.JWTSecret))
	projects.POST("", projectHandler.Create)
	projects.GET("", projectHandler.ListProject)
	projects.GET("/:id", projectHandler.Get)
	projects.PATCH("/:id", projectHandler.Update)
	projects.POST("/:id/send", projectHandler.Send)
	projects.POST("/:id/milestones", milestoneHandler.Create)
	projects.GET("/:id/milestones", milestoneHandler.List)
	projects.PATCH("/:id/milestones/:mid", milestoneHandler.Update)
	projects.DELETE("/:id/milestones/:mid", milestoneHandler.Delete)
	projects.POST("/:id/unlock", projectHandler.Unlock)
	projects.GET("/:id/deliverables", deliverableHandler.List)
	projects.POST("/:id/deliverables", deliverableHandler.Submit)
	projects.GET("/:id/deliverables/:did/file", deliverableHandler.File)
	projects.POST("/:id/deliverables/:did/approve", deliverableHandler.Review)
	projects.POST("/:id/deliverables/:did/request-changes", deliverableHandler.RequestChanges)
	projects.POST("/:id/review", profileHandler.CreateReview)

	// User & Auth Endpoint
	r.POST("/auth/register", authHandler.Register)
	r.POST("/auth/login", authHandler.Login)
	r.GET("/auth/me", auth.RequireAuth(cfg.JWTSecret), authHandler.Me)

	chat := r.Group("/chat", auth.RequireAuth(cfg.JWTSecret))
	chat.POST("/ws-ticket", chatHandler.RequestTicket)
	chat.GET("/unread", chatHandler.UnreadTotal)
	chat.GET("/presence", chatHandler.Presence)
	chat.PATCH("/presence", chatHandler.UpdatePresence)
	r.GET("/chat/ws", chatHandler.ServeWS)

	conversations := r.Group("/conversations", auth.RequireAuth(cfg.JWTSecret))
	conversations.GET("", chatHandler.ListConversations)
	conversations.POST("", chatHandler.OpenConversation)
	conversations.GET("/:id/messages", chatHandler.ListMessages)
	conversations.POST("/:id/messages", chatHandler.SendMessage)
	conversations.POST("/:id/read", chatHandler.MarkRead)

	users := r.Group("/users", auth.RequireAuth(cfg.JWTSecret))
	users.GET("", searchHandler.SearchUser)
	users.GET("/:id", userHandler.GetUser)
	users.GET("/:id/profile", profileHandler.Get)

	search := r.Group("/search", auth.RequireAuth(cfg.JWTSecret))
	search.GET("/projects", searchHandler.SearchProject)
	search.GET("/all", searchHandler.SearchAll)

	// Share Token
	share := r.Group("/share", auth.RequireAuth(cfg.JWTSecret))
	share.GET("/:token", shareHandler.Get)
	share.POST("/:token/approve", shareHandler.Approve)
	share.POST("/:token/request-changes", shareHandler.RequestChanges)

	return r
}

func splitAndTrim(s string) []string {
	var out []string
	start := 0
	for i := 0; i <= len(s); i++ {
		if i == len(s) || s[i] == ',' {
			part := trimSpace(s[start:i])
			if part != "" {
				out = append(out, part)
			}
			start = i + 1
		}
	}
	return out
}

func trimSpace(s string) string {
	for len(s) > 0 && (s[0] == ' ' || s[0] == '\t') {
		s = s[1:]
	}
	for len(s) > 0 && (s[len(s)-1] == ' ' || s[len(s)-1] == '\t') {
		s = s[:len(s)-1]
	}
	return s
}
