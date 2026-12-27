# syntax=docker/dockerfile:1

FROM golang:1.26-alpine AS build

WORKDIR /src

COPY go.mod go.sum ./
RUN go mod download

COPY . .

# Pure-Go build: Postgres driver needs no cgo. SQLite support compiles a stub.
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

FROM alpine:3.22

RUN apk add --no-cache ca-certificates tzdata

WORKDIR /app

COPY --from=build /out/server /app/server

ENV PORT=8081 \
    UPLOAD_DIR=/app/uploads

RUN mkdir -p /app/uploads

EXPOSE 8081

CMD ["/app/server"]
