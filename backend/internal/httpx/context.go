package httpx

import "github.com/gin-gonic/gin"

const ContextKeyUserID = "userID"
const ContextKeyUserRole = "userRole"
const ContextKeyUserEmail = "userEmail"

func UserID(c *gin.Context) (uint, bool) {
	v, exists := c.Get(ContextKeyUserID)

	if !exists {
		return 0, false
	}

	id, ok := v.(uint)
	return id, ok
}

func UserRole(c *gin.Context) (string, bool) {
	v, exists := c.Get(ContextKeyUserRole)

	if !exists {
		return "", false
	}

	role, ok := v.(string)
	return role, ok
}

func UserEmail(c *gin.Context) (string, bool) {
	v, exists := c.Get(ContextKeyUserEmail)

	if !exists {
		return "", false
	}

	email, ok := v.(string)
	return email, ok
}
