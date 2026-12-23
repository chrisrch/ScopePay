package dto

type UserRequest struct {
	Name string `json:"name"  binding:"required,max=120"`
}

type UserResponse struct {
	Name string `json:"freelancerName"  binding:"required,max=120"`
	Role string `json:"role" binding:"required"`
}
