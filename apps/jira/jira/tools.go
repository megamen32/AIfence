package jira

import "context"

type Tools struct{ service *Service }

func NewTools(service *Service) *Tools {
	if service == nil {
		panic("jira: service is required")
	}
	return &Tools{service: service}
}
func (t *Tools) Sites(ctx context.Context, _ EmptyInput) (SitesResult, error) {
	return t.service.ListSites(ctx)
}
func (t *Tools) Search(ctx context.Context, in SearchInput) (SearchResult, error) {
	return t.service.SearchIssues(ctx, in)
}
func (t *Tools) Issue(ctx context.Context, in IssueInput) (IssueResult, error) {
	return t.service.GetIssue(ctx, in)
}
func (t *Tools) Projects(ctx context.Context, in ProjectInput) (ProjectResult, error) {
	return t.service.ListProjects(ctx, in)
}
