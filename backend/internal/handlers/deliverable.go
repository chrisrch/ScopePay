package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/gadzz/scopepay/internal/dto"
	"github.com/gadzz/scopepay/internal/httpx"
	"github.com/gadzz/scopepay/internal/models"
	"github.com/gadzz/scopepay/internal/service"
	"github.com/gin-gonic/gin"
)

type DeliverableHandler struct {
	svc       *service.DeliverableService
	uploadDir string
	maxBytes  int64
}

func NewDeliverableHandler(svc *service.DeliverableService, uploadDir string, maxUploadMB int64) *DeliverableHandler {
	if maxUploadMB <= 0 {
		maxUploadMB = 25
	}
	return &DeliverableHandler{
		svc:       svc,
		uploadDir: uploadDir,
		maxBytes:  maxUploadMB * 1024 * 1024,
	}
}

func (h *DeliverableHandler) List(c *gin.Context) {
	userID, ok := currentUserID(c)
	if !ok {
		return
	}
	projectID, ok := parseUintParam(c, "id")
	if !ok {
		return
	}

	items, role, err := h.svc.List(c.Request.Context(), userID, projectID)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"viewerRole":   role,
		"deliverables": dto.NewDeliverableResponses(items),
	})
}

func (h *DeliverableHandler) Submit(c *gin.Context) {
	userID, ok := currentUserID(c)
	if !ok {
		return
	}
	projectID, ok := parseUintParam(c, "id")
	if !ok {
		return
	}

	in, cleanup, err := h.readSubmission(c, projectID)
	if err != nil {
		if cleanup != nil {
			cleanup()
		}
		httpx.WriteError(c, err)
		return
	}

	d, err := h.svc.Submit(c.Request.Context(), userID, projectID, in)
	if err != nil {
		// Only remove the upload when the record was not persisted.
		if cleanup != nil {
			cleanup()
		}
		httpx.WriteError(c, err)
		return
	}
	c.JSON(http.StatusCreated, dto.NewDeliverableResponse(d))
}

// readSubmission accepts either multipart/form-data (with an optional file) or
// plain JSON for link-only submissions.
func (h *DeliverableHandler) readSubmission(c *gin.Context, projectID uint) (service.SubmitDeliverableInput, func(), error) {
	contentType := c.ContentType()

	if !strings.HasPrefix(contentType, "multipart/form-data") {
		var req struct {
			MilestoneID uint   `json:"milestoneId" binding:"required"`
			Title       string `json:"title"       binding:"required,max=200"`
			Notes       string `json:"notes"       binding:"max=4000"`
			LinkURL     string `json:"linkUrl"     binding:"max=2000"`
		}
		if err := httpx.BindJSON(c, &req); err != nil {
			return service.SubmitDeliverableInput{}, nil, err
		}
		return service.SubmitDeliverableInput{
			MilestoneID: req.MilestoneID,
			Title:       req.Title,
			Notes:       req.Notes,
			LinkURL:     req.LinkURL,
		}, nil, nil
	}

	// Cap the whole request, not just one part, so a large body is rejected early.
	if c.Request.ContentLength > h.maxBytes {
		return service.SubmitDeliverableInput{}, nil, httpx.NewValidationError(map[string]string{
			"file": fmt.Sprintf("file is larger than %d MB", h.maxBytes/(1024*1024)),
		})
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, h.maxBytes)

	milestoneID, err := strconv.ParseUint(c.PostForm("milestoneId"), 10, 64)
	if err != nil || milestoneID == 0 {
		return service.SubmitDeliverableInput{}, nil, httpx.NewValidationError(map[string]string{
			"milestoneId": "choose a milestone",
		})
	}

	in := service.SubmitDeliverableInput{
		MilestoneID: uint(milestoneID),
		Title:       strings.TrimSpace(c.PostForm("title")),
		Notes:       c.PostForm("notes"),
		LinkURL:     strings.TrimSpace(c.PostForm("linkUrl")),
	}

	fh, err := c.FormFile("file")
	if err != nil {
		if err == http.ErrMissingFile {
			return in, nil, nil
		}
		return service.SubmitDeliverableInput{}, nil, httpx.NewValidationError(map[string]string{
			"file": "could not read the uploaded file",
		})
	}

	if fh.Size > h.maxBytes {
		return service.SubmitDeliverableInput{}, nil, httpx.NewValidationError(map[string]string{
			"file": fmt.Sprintf("file is larger than %d MB", h.maxBytes/(1024*1024)),
		})
	}

	storagePath, mimeType, err := h.saveUpload(projectID, fh)
	if err != nil {
		return service.SubmitDeliverableInput{}, nil, err
	}

	cleanup := func() { _ = os.Remove(storagePath) }

	in.FileName = filepath.Base(fh.Filename)
	in.FileSize = fh.Size
	in.StoragePath = storagePath
	in.MimeType = mimeType
	return in, cleanup, nil
}

// saveUpload streams the part to disk under uploadDir/project-<id>/ with a random
// prefix, so two files with the same name never collide.
func (h *DeliverableHandler) saveUpload(projectID uint, fh *multipart.FileHeader) (string, string, error) {
	dir := filepath.Join(h.uploadDir, fmt.Sprintf("project-%d", projectID))
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", "", err
	}

	var b [8]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", "", err
	}

	safe := sanitizeFilename(fh.Filename)
	name := hex.EncodeToString(b[:]) + "-" + safe
	dest := filepath.Join(dir, name)

	src, err := fh.Open()
	if err != nil {
		return "", "", err
	}
	defer src.Close()

	out, err := os.Create(dest)
	if err != nil {
		return "", "", err
	}
	defer out.Close()

	if _, err := io.Copy(out, io.LimitReader(src, h.maxBytes)); err != nil {
		_ = os.Remove(dest)
		return "", "", err
	}

	mimeType := fh.Header.Get("Content-Type")
	if mimeType == "" {
		mimeType = "application/octet-stream"
	}
	return dest, mimeType, nil
}

// File streams a stored upload back to an authorised viewer.
func (h *DeliverableHandler) File(c *gin.Context) {
	userID, ok := currentUserID(c)
	if !ok {
		return
	}
	projectID, ok := parseUintParam(c, "id")
	if !ok {
		return
	}
	deliverableID, ok := parseUintParam(c, "did")
	if !ok {
		return
	}

	d, err := h.svc.Get(c.Request.Context(), userID, projectID, deliverableID)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	h.serveFile(c, d)
}

// serveFile writes a stored deliverable file, refusing paths outside the upload root.
func (h *DeliverableHandler) serveFile(c *gin.Context, d *models.Deliverable) {
	if d.StoragePath == "" {
		httpx.WriteError(c, httpx.ErrNotFound)
		return
	}

	absRoot, err := filepath.Abs(h.uploadDir)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	absFile, err := filepath.Abs(d.StoragePath)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	if !strings.HasPrefix(absFile, absRoot+string(os.PathSeparator)) {
		httpx.WriteError(c, httpx.ErrForbidden)
		return
	}

	if _, err := os.Stat(absFile); err != nil {
		httpx.WriteError(c, httpx.ErrNotFound)
		return
	}

	name := d.FileName
	if name == "" {
		name = filepath.Base(absFile)
	}
	c.FileAttachment(absFile, name)
}

func (h *DeliverableHandler) Review(c *gin.Context) {
	userID, ok := currentUserID(c)
	if !ok {
		return
	}
	projectID, ok := parseUintParam(c, "id")
	if !ok {
		return
	}
	deliverableID, ok := parseUintParam(c, "did")
	if !ok {
		return
	}

	var req dto.ReviewDeliverableRequest
	if err := httpx.BindJSON(c, &req); err != nil {
		httpx.WriteError(c, err)
		return
	}

	d, err := h.svc.Review(c.Request.Context(), userID, projectID, deliverableID, true, req.Note)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	c.JSON(http.StatusOK, dto.NewDeliverableResponse(d))
}

func (h *DeliverableHandler) RequestChanges(c *gin.Context) {
	userID, ok := currentUserID(c)
	if !ok {
		return
	}
	projectID, ok := parseUintParam(c, "id")
	if !ok {
		return
	}
	deliverableID, ok := parseUintParam(c, "did")
	if !ok {
		return
	}

	var req dto.ReviewDeliverableRequest
	if err := httpx.BindJSON(c, &req); err != nil {
		httpx.WriteError(c, err)
		return
	}

	d, err := h.svc.Review(c.Request.Context(), userID, projectID, deliverableID, false, req.Note)
	if err != nil {
		httpx.WriteError(c, err)
		return
	}
	c.JSON(http.StatusOK, dto.NewDeliverableResponse(d))
}

// sanitizeFilename keeps the basename only and strips characters that are
// awkward on disk or in a Content-Disposition header.
func sanitizeFilename(name string) string {
	name = filepath.Base(strings.TrimSpace(name))
	name = strings.ReplaceAll(name, "\\", "-")
	name = strings.Map(func(r rune) rune {
		switch {
		case r >= 'a' && r <= 'z', r >= 'A' && r <= 'Z', r >= '0' && r <= '9':
			return r
		case r == '.', r == '-', r == '_':
			return r
		default:
			return '-'
		}
	}, name)
	name = strings.Trim(name, ".-")
	if name == "" {
		return "upload"
	}
	if len(name) > 120 {
		ext := filepath.Ext(name)
		if len(ext) > 16 {
			ext = ""
		}
		name = name[:120-len(ext)] + ext
	}
	return name
}