package handlers

import (
	"errors"
	"net/http"
	"net/url"
	"strings"

	"agent/jira"
	"agent/views"
)

type Handler struct{ service *jira.Service }

func New(service *jira.Service) *Handler {
	if service == nil {
		panic("jira: service is required")
	}
	return &Handler{service: service}
}
func query(r *http.Request) jira.SearchInput {
	q := r.URL.Query()
	return jira.SearchInput{SiteID: q.Get("site"), Project: q.Get("project"), Text: q.Get("q"), Status: q.Get("status"), NextPageToken: q.Get("next_page_token"), Limit: 30}
}
func (h *Handler) Home(w http.ResponseWriter, r *http.Request) error {
	in := query(r)
	page := views.Page{SelectedSite: in.SiteID, Query: in.Text, Project: in.Project, Status: in.Status}
	if page.Status == "" {
		page.Status = "open"
	}
	sites, err := h.service.ListSites(r.Context())
	if err != nil {
		page.Results.Notice = notice(err)
		return renderHome(w, r, page)
	}
	for _, site := range sites.Sites {
		page.Sites = append(page.Sites, views.Site{ID: site.ID, Name: site.Name, URL: site.URL})
		if site.ID == in.SiteID {
			page.SiteName = site.Name
		}
	}
	if in.SiteID == "" && len(sites.Sites) == 1 {
		in.SiteID = sites.Sites[0].ID
		page.SelectedSite = in.SiteID
		page.SiteName = sites.Sites[0].Name
	}
	if len(sites.Sites) == 0 {
		page.Results.Notice = &views.Notice{Title: "Connect a Jira site", Message: "Your connection has no readable Jira site. Authorize a Jira site in this app's Airlock resource settings."}
		return renderHome(w, r, page)
	}
	if in.SiteID == "" {
		page.Results.Notice = &views.Notice{Title: "Choose your Jira site", Message: "Choose a site above to load its projects and open issues."}
		return renderHome(w, r, page)
	}
	// Project suggestions improve filtering, while a typed key/name remains
	// usable even when the caller can see more than one page of projects.
	projects, projectErr := h.service.ListProjects(r.Context(), jira.ProjectInput{SiteID: in.SiteID, Limit: 100})
	if projectErr == nil {
		for _, p := range projects.Projects {
			page.Projects = append(page.Projects, views.Project{Key: p.Key, Name: p.Name})
		}
	}
	result, err := h.service.SearchIssues(r.Context(), in)
	page.Results = resultModel(result, in, err)
	return renderHome(w, r, page)
}
func renderHome(w http.ResponseWriter, r *http.Request, page views.Page) error {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "private, no-store")
	return views.Home(page).Render(r.Context(), w)
}
func (h *Handler) Search(w http.ResponseWriter, r *http.Request) error {
	if !strings.EqualFold(r.Header.Get("HX-Request"), "true") {
		return h.Home(w, r)
	}
	in := query(r)
	result, err := h.service.SearchIssues(r.Context(), in)
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "private, no-store")
	return views.Results(resultModel(result, in, err)).Render(r.Context(), w)
}
func (h *Handler) Issue(w http.ResponseWriter, r *http.Request) error {
	q := r.URL.Query()
	out, err := h.service.GetIssue(r.Context(), jira.IssueInput{SiteID: q.Get("site"), Key: q.Get("key")})
	model := views.DetailModel{BackURL: "/app?" + url.Values{"site": {q.Get("site")}}.Encode()}
	if err != nil {
		model.Notice = notice(err)
	} else {
		model.Issue = issueModel(out.Issue)
		model.SiteID = out.Source.SiteID
		model.SourceURL = out.Source.URL
		model.RetrievedAt = out.Source.RetrievedAt
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "private, no-store")
	return views.Detail(model).Render(r.Context(), w)
}
func resultModel(result jira.SearchResult, in jira.SearchInput, err error) views.ResultsModel {
	model := views.ResultsModel{SiteID: in.SiteID, Project: strings.TrimSpace(in.Project), IsLast: true}
	if err != nil {
		model.Notice = notice(err)
		return model
	}
	model.SiteID = result.Source.SiteID
	model.SourceURL = result.Source.URL
	model.RetrievedAt = result.Source.RetrievedAt
	model.JQL = result.Source.JQL
	model.IsLast = result.IsLast
	model.Issues = make([]views.Issue, 0, len(result.Issues))
	for _, issue := range result.Issues {
		model.Issues = append(model.Issues, issueModel(issue))
		switch issue.StatusCategory {
		case "new":
			model.ToDoCount++
		case "indeterminate":
			model.InProgressCount++
		case "done":
			model.DoneCount++
		}
	}
	if result.NextPageToken != "" {
		values := url.Values{"site": {result.Source.SiteID}, "project": {in.Project}, "q": {in.Text}, "status": {in.Status}, "next_page_token": {result.NextPageToken}}
		model.NextURL = "/search?" + values.Encode()
	}
	return model
}
func issueModel(in jira.Issue) views.Issue {
	return views.Issue{Key: in.Key, Summary: in.Summary, Status: in.Status, StatusCategory: in.StatusCategory, Type: in.Type, Priority: in.Priority, Assignee: in.Assignee, Updated: in.Updated, URL: in.URL, Description: in.Description, ProjectKey: in.ProjectKey, ProjectName: in.ProjectName, Labels: in.Labels}
}
func notice(err error) *views.Notice {
	out := &views.Notice{Title: "Jira is unavailable", Message: "The request could not finish. Try again."}
	var e *jira.Error
	if !errors.As(err, &e) {
		return out
	}
	out.Message = e.Message
	switch e.Code {
	case "authorization_required", "connection_required":
		out.Title = "Connect Jira"
	case "site_required":
		out.Title = "Choose a Jira site"
	case "no_sites":
		out.Title = "Connect a Jira site"
	case "site_forbidden", "forbidden":
		out.Title = "Access needed"
	case "invalid_input", "invalid_query":
		out.Title = "Check the search"
	case "not_found":
		out.Title = "Issue not available"
	case "rate_limited":
		out.Title = "Give Jira a moment"
	case "timeout":
		out.Title = "Jira took too long"
	}
	if u, err := url.Parse(e.ActionURL); err == nil && (u.Scheme == "https" || u.Scheme == "http") && u.Host != "" && u.User == nil {
		out.ActionURL = e.ActionURL
		out.ActionLabel = "Connect Jira"
	}
	return out
}
