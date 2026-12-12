package jira

import (
	"context"
	"errors"
)

type Request struct {
	Method string
	Path   string
	Body   any
}
type Gateway interface {
	Request(context.Context, Request) ([]byte, error)
}

type Error struct {
	Code      string
	Message   string
	Status    int
	ActionURL string
}

func (e *Error) Error() string { return e.Message }
func ErrorCode(err error) string {
	var e *Error
	if errors.As(err, &e) {
		return e.Code
	}
	return "unavailable"
}
func fail(code, message string, status int) error {
	return &Error{Code: code, Message: message, Status: status}
}

type Site struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	URL  string `json:"url"`
}
type SitesResult struct {
	Sites []Site `json:"sites"`
}
type EmptyInput struct{}

type SearchInput struct {
	SiteID        string `json:"site_id,omitempty" description:"Atlassian cloud site ID from list_sites. Optional only when one Jira site is available."`
	Project       string `json:"project,omitempty" description:"Project key or name. A literal filter; never JQL."`
	Text          string `json:"text,omitempty" description:"Free text to find in issue fields. Maximum 250 characters."`
	Status        string `json:"status,omitempty" description:"open (default); in_progress; done; or all." enum:"open,in_progress,done,all" default:"open"`
	Limit         int    `json:"limit,omitempty" description:"Page size from 1 to 100. Default 30." minimum:"1" maximum:"100"`
	NextPageToken string `json:"next_page_token,omitempty" description:"Opaque cursor from the previous result. Keep the same filters."`
}
type IssueInput struct {
	SiteID string `json:"site_id,omitempty" description:"Atlassian cloud site ID. Optional only when one Jira site is available."`
	Key    string `json:"key" description:"Issue key; such as AIR-42."`
}
type ProjectInput struct {
	SiteID  string `json:"site_id,omitempty" description:"Atlassian cloud site ID. Optional only when one Jira site is available."`
	Query   string `json:"query,omitempty" description:"Literal project name or key search."`
	StartAt int    `json:"start_at,omitempty" description:"Offset returned by the previous page. Default 0." minimum:"0" maximum:"1000000"`
	Limit   int    `json:"limit,omitempty" description:"Page size from 1 to 100. Default 50." minimum:"1" maximum:"100"`
}
type Source struct {
	Provider    string `json:"provider"`
	Kind        string `json:"kind"`
	SiteID      string `json:"site_id"`
	SiteURL     string `json:"site_url"`
	URL         string `json:"url"`
	APIPath     string `json:"api_path"`
	JQL         string `json:"jql,omitempty"`
	RetrievedAt string `json:"retrieved_at"`
}
type Issue struct {
	ID             string   `json:"id"`
	Key            string   `json:"key"`
	Summary        string   `json:"summary"`
	Status         string   `json:"status"`
	StatusCategory string   `json:"status_category"`
	Type           string   `json:"type,omitempty"`
	Priority       string   `json:"priority,omitempty"`
	Assignee       string   `json:"assignee,omitempty"`
	Reporter       string   `json:"reporter,omitempty"`
	ProjectKey     string   `json:"project_key,omitempty"`
	ProjectName    string   `json:"project_name,omitempty"`
	Description    string   `json:"description,omitempty"`
	Created        string   `json:"created,omitempty"`
	Updated        string   `json:"updated,omitempty"`
	Labels         []string `json:"labels"`
	URL            string   `json:"url"`
}
type SearchResult struct {
	Issues        []Issue `json:"issues"`
	NextPageToken string  `json:"next_page_token,omitempty"`
	IsLast        bool    `json:"is_last"`
	PageSize      int     `json:"page_size"`
	Source        Source  `json:"source"`
}
type IssueResult struct {
	Issue  Issue  `json:"issue"`
	Source Source `json:"source"`
}
type Project struct {
	ID   string `json:"id"`
	Key  string `json:"key"`
	Name string `json:"name"`
	Type string `json:"type,omitempty"`
	URL  string `json:"url"`
}
type ProjectResult struct {
	Projects    []Project `json:"projects"`
	StartAt     int       `json:"start_at"`
	NextStartAt *int      `json:"next_start_at,omitempty"`
	IsLast      bool      `json:"is_last"`
	Total       *int      `json:"total,omitempty"`
	Source      Source    `json:"source"`
}
