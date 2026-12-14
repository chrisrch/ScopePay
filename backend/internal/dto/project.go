package dto

type CreateProjectRequest struct {
	FreelancerName  string `json:"freelancerName"  binding:"required,max=120"`
	FreelancerEmail string `json:"freelancerEmail" binding:"required,email,max=254"`
	RawRequest      string `json:"rawRequest"  binding:"required,min=10,max=5000"`
}

type UpdateProjectRequest struct {
	FreelancerName  *string `json:"freelancerName"   binding:"omitempty,max=120"`
	FreelancerEmail *string `json:"freelancerEmail"  binding:"omitempty,email,max=254"`
	RawRequest      *string `json:"rawRequest"   binding:"omitempty,min=10,max=5000"`
	Title           *string `json:"title"        binding:"omitempty,max=200"`
	ScopeSummary    *string `json:"scopeSummary" binding:"omitempty,max=5000"`
}

type SendProjectResponse struct {
	ShareURL string `json:"shareUrl"`
}
