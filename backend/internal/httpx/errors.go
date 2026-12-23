package httpx

import "errors"

type StateError struct{ Message string }

func (e *StateError) Error() string { return e.Message }

func NewStateError(msg string) error { return &StateError{Message: msg} }

var (
	ErrUnauthorized = errors.New("unauthorized")
	ErrForbidden    = errors.New("forbidden")
	ErrNotFound     = errors.New("not found")
	ErrConflict     = errors.New("conflict")
)

type ForbiddenError struct{ Message string }

func (e *ForbiddenError) Error() string { return e.Message }

func NewForbiddenError(msg string) error { return &ForbiddenError{Message: msg} }

type UnauthorizedError struct{ Message string }

func (e *UnauthorizedError) Error() string { return e.Message }

func NewUnauthorizedError(msg string) error { return &UnauthorizedError{Message: msg} }

type ConflictError struct{ Message string }

func (e *ConflictError) Error() string { return e.Message }

func NewConflictError(msg string) error { return &ConflictError{Message: msg} }
