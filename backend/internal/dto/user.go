package dto

type UserRequest struct {
	Name string `json:"name"  binding:"required,max=120"`
}

type UserResponse struct {
	ID           uint   `json:"id"`
	Email        string `json:"email"`
	Name         string `json:"name"`
	Role         string `json:"role"`
	ShowPresence bool   `json:"showPresence"`
	Online       bool   `json:"online"`
}
