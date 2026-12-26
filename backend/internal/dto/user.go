package dto

type UserRequest struct {
	Name string `json:"name"  binding:"required,max=120"`
}

type UserResponse struct {
	ID    uint   `gorm:"primaryKey" json:"id"`
	Email string `gorm:"uniqueIndex;not null" json:"email"`
	Name  string `json:"name"`
	Role  string `json:"role"`
}
