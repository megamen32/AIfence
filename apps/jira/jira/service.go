package jira

import (
	"context"
	"encoding/json"
	"fmt"
	"net/url"
	"regexp"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/airlockrun/agentsdk"
)

const AccessibleSitesPath = "/oauth/token/accessible-resources"

var cloudIDPattern = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9-]{7,127}$`)
var issueKeyPattern = regexp.MustCompile(`^[A-Z][A-Z0-9_]*-[1-9][0-9]*$`)
var fields = []string{"summary", "status", "issuetype", "priority", "assignee", "reporter", "project", "created", "updated", "labels"}

type Service struct {
	gateway Gateway
	now     func() time.Time
}

func NewService(gateway Gateway, now func() time.Time) *Service {
	if gateway == nil {
		panic("jira: gateway is required")
	}
	if now == nil {
		now = time.Now
	}
	return &Service{gateway: gateway, now: now}
}
func requireUser(ctx context.Context) error {
	c := agentsdk.CallerFromContext(ctx)
	if _, ok := c.User(); !ok {
		return fail("user_required", "Sign in to Airlock to use your Jira connection.", 401)
	}
	if c.Access() != agentsdk.AccessUser && c.Access() != agentsdk.AccessAdmin {
		return fail("forbidden", "Your Airlock account needs access to this app.", 403)
	}
	return nil
}
func (s *Service) ListSites(ctx context.Context) (SitesResult, error) {
	if err := requireUser(ctx); err != nil {
		return SitesResult{}, err
	}
	b, err := s.gateway.Request(ctx, Request{Method: "GET", Path: AccessibleSitesPath})
	if err != nil {
		return SitesResult{}, err
	}
	var raw []struct {
		ID, Name, URL string
		Scopes        []string
	}
	if err = json.Unmarshal(b, &raw); err != nil {
		return SitesResult{}, fail("invalid_response", "Jira returned an unreadable site list. Try again.", 502)
	}
	out := SitesResult{Sites: []Site{}}
	seen := map[string]bool{}
	for _, v := range raw {
		usable := false
		for _, scope := range v.Scopes {
			if scope == "read:jira-work" {
				usable = true
			}
		}
		if !usable {
			continue
		}
		u, e := url.Parse(v.URL)
		if e != nil || u.Scheme != "https" || u.Host == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || !cloudIDPattern.MatchString(v.ID) {
			return SitesResult{}, fail("invalid_response", "Jira returned an invalid site address.", 502)
		}
		if seen[v.ID] {
			continue
		}
		seen[v.ID] = true
		out.Sites = append(out.Sites, Site{ID: v.ID, Name: v.Name, URL: strings.TrimRight(v.URL, "/")})
	}
	return out, nil
}
func (s *Service) ResolveSite(ctx context.Context, id string) (Site, error) {
	if id != "" && !cloudIDPattern.MatchString(id) {
		return Site{}, fail("invalid_input", "Choose a valid Jira site.", 400)
	}
	sites, err := s.ListSites(ctx)
	if err != nil {
		return Site{}, err
	}
	if len(sites.Sites) == 0 {
		return Site{}, fail("no_sites", "This connection has no readable Jira site. Authorize a Jira site in this app's Airlock resource settings.", 409)
	}
	if id != "" {
		for _, site := range sites.Sites {
			if site.ID == id {
				return site, nil
			}
		}
		return Site{}, fail("site_forbidden", "This Jira site is not available to your connection. Choose one from list_sites.", 403)
	}
	if len(sites.Sites) != 1 {
		return Site{}, fail("site_required", "Several Jira sites are connected. Use list_sites and choose the intended site.", 409)
	}
	return sites.Sites[0], nil
}
func validateText(value, label string, max int) error {
	if utf8.RuneCountInString(value) > max {
		return fail("invalid_input", fmt.Sprintf("%s is too long; use at most %d characters.", label, max), 400)
	}
	for _, r := range value {
		if unicode.IsControl(r) {
			return fail("invalid_input", label+" cannot contain control characters.", 400)
		}
	}
	return nil
}
func quoteJQL(value string) string {
	return `"` + strings.NewReplacer(`\`, `\\`, `"`, `\"`).Replace(value) + `"`
}
func literalText(value string) string {
	var b strings.Builder
	for _, r := range value {
		if strings.ContainsRune(`+-&|!(){}[]^"~*?:\/`, r) {
			b.WriteByte('\\')
		}
		b.WriteRune(r)
	}
	return b.String()
}
func BuildJQL(in SearchInput) (string, error) {
	if err := validateText(in.Project, "Project", 128); err != nil {
		return "", err
	}
	if err := validateText(in.Text, "Search", 250); err != nil {
		return "", err
	}
	parts := []string{}
	if project := strings.TrimSpace(in.Project); project != "" {
		parts = append(parts, "project = "+quoteJQL(project))
	}
	if text := strings.TrimSpace(in.Text); text != "" {
		parts = append(parts, "text ~ "+quoteJQL(literalText(text)))
	}
	switch in.Status {
	case "", "open":
		parts = append(parts, `statusCategory != "Done"`)
	case "in_progress":
		parts = append(parts, `statusCategory = "In Progress"`)
	case "done":
		parts = append(parts, `statusCategory = "Done"`)
	case "all":
	default:
		return "", fail("invalid_input", "Status must be open, in_progress, done, or all.", 400)
	}
	if len(parts) == 0 {
		// Enhanced search requires a bounded query. This condition includes all
		// Jira issues while retaining a concrete field predicate.
		parts = append(parts, `created >= "1970-01-01"`)
	}
	return strings.Join(parts, " AND ") + " ORDER BY updated DESC, key ASC", nil
}
func pageLimit(n, def int) (int, error) {
	if n == 0 {
		return def, nil
	}
	if n < 1 || n > 100 {
		return 0, fail("invalid_input", "Page size must be from 1 to 100.", 400)
	}
	return n, nil
}
func (s *Service) SearchIssues(ctx context.Context, in SearchInput) (SearchResult, error) {
	jql, err := BuildJQL(in)
	if err != nil {
		return SearchResult{}, err
	}
	limit, err := pageLimit(in.Limit, 30)
	if err != nil {
		return SearchResult{}, err
	}
	if err := validateText(in.NextPageToken, "Page cursor", 8192); err != nil {
		return SearchResult{}, err
	}
	site, err := s.ResolveSite(ctx, in.SiteID)
	if err != nil {
		return SearchResult{}, err
	}
	path := "/ex/jira/" + site.ID + "/rest/api/3/search/jql"
	body := struct {
		JQL           string   `json:"jql"`
		MaxResults    int      `json:"maxResults"`
		Fields        []string `json:"fields"`
		NextPageToken string   `json:"nextPageToken,omitempty"`
	}{jql, limit, fields, in.NextPageToken}
	b, err := s.gateway.Request(ctx, Request{Method: "POST", Path: path, Body: body})
	if err != nil {
		return SearchResult{}, err
	}
	var raw struct {
		Issues        []rawIssue `json:"issues"`
		NextPageToken string     `json:"nextPageToken"`
		IsLast        *bool      `json:"isLast"`
	}
	if err = json.Unmarshal(b, &raw); err != nil || raw.Issues == nil {
		return SearchResult{}, fail("invalid_response", "Jira returned an unreadable issue page. Try again.", 502)
	}
	if raw.NextPageToken != "" && raw.NextPageToken == in.NextPageToken {
		return SearchResult{}, fail("invalid_response", "Jira returned the same page cursor. Refresh the search.", 502)
	}
	last := raw.NextPageToken == ""
	if raw.IsLast != nil {
		last = *raw.IsLast
		if !last && raw.NextPageToken == "" {
			return SearchResult{}, fail("invalid_response", "Jira omitted the next page cursor. Refresh the search.", 502)
		}
	}
	if last {
		raw.NextPageToken = ""
	}
	out := SearchResult{Issues: []Issue{}, NextPageToken: raw.NextPageToken, IsLast: last, PageSize: limit, Source: s.source(site, path, site.URL+"/issues/?jql="+url.QueryEscape(jql), jql)}
	for _, v := range raw.Issues {
		issue, err := mapIssue(v, site)
		if err != nil {
			return SearchResult{}, err
		}
		out.Issues = append(out.Issues, issue)
	}
	return out, nil
}
func (s *Service) GetIssue(ctx context.Context, in IssueInput) (IssueResult, error) {
	key := strings.ToUpper(strings.TrimSpace(in.Key))
	if !issueKeyPattern.MatchString(key) || len(key) > 128 {
		return IssueResult{}, fail("invalid_input", "Enter a Jira issue key, such as AIR-42.", 400)
	}
	site, err := s.ResolveSite(ctx, in.SiteID)
	if err != nil {
		return IssueResult{}, err
	}
	query := url.Values{"fields": {strings.Join(append(append([]string{}, fields...), "description"), ",")}}
	path := "/ex/jira/" + site.ID + "/rest/api/3/issue/" + url.PathEscape(key) + "?" + query.Encode()
	b, err := s.gateway.Request(ctx, Request{Method: "GET", Path: path})
	if err != nil {
		return IssueResult{}, err
	}
	var raw rawIssue
	if err = json.Unmarshal(b, &raw); err != nil {
		return IssueResult{}, fail("invalid_response", "Jira returned an unreadable issue. Try again.", 502)
	}
	issue, err := mapIssue(raw, site)
	if err != nil {
		return IssueResult{}, err
	}
	return IssueResult{Issue: issue, Source: s.source(site, path, issue.URL, "")}, nil
}
func (s *Service) ListProjects(ctx context.Context, in ProjectInput) (ProjectResult, error) {
	if in.StartAt < 0 || in.StartAt > 1000000 {
		return ProjectResult{}, fail("invalid_input", "Project page offset is invalid.", 400)
	}
	if err := validateText(in.Query, "Project search", 128); err != nil {
		return ProjectResult{}, err
	}
	limit, err := pageLimit(in.Limit, 50)
	if err != nil {
		return ProjectResult{}, err
	}
	site, err := s.ResolveSite(ctx, in.SiteID)
	if err != nil {
		return ProjectResult{}, err
	}
	query := url.Values{"startAt": {fmt.Sprint(in.StartAt)}, "maxResults": {fmt.Sprint(limit)}, "orderBy": {"name"}}
	if strings.TrimSpace(in.Query) != "" {
		query.Set("query", strings.TrimSpace(in.Query))
	}
	path := "/ex/jira/" + site.ID + "/rest/api/3/project/search?" + query.Encode()
	b, err := s.gateway.Request(ctx, Request{Method: "GET", Path: path})
	if err != nil {
		return ProjectResult{}, err
	}
	var raw struct {
		StartAt int   `json:"startAt"`
		IsLast  *bool `json:"isLast"`
		Total   *int  `json:"total"`
		Values  []struct {
			ID, Key, Name  string
			ProjectTypeKey string `json:"projectTypeKey"`
		} `json:"values"`
	}
	if err = json.Unmarshal(b, &raw); err != nil || raw.Values == nil || raw.StartAt != in.StartAt {
		return ProjectResult{}, fail("invalid_response", "Jira returned an unreadable project page. Try again.", 502)
	}
	next := raw.StartAt + len(raw.Values)
	last := len(raw.Values) < limit
	if raw.Total != nil {
		last = next >= *raw.Total
	}
	if raw.IsLast != nil {
		last = *raw.IsLast
	}
	if !last && len(raw.Values) == 0 {
		return ProjectResult{}, fail("invalid_response", "Jira returned an empty project page with more pages. Refresh the list.", 502)
	}
	out := ProjectResult{Projects: []Project{}, StartAt: raw.StartAt, IsLast: last, Total: raw.Total, Source: s.source(site, path, site.URL+"/jira/projects", "")}
	if !last {
		out.NextStartAt = &next
	}
	for _, v := range raw.Values {
		out.Projects = append(out.Projects, Project{ID: v.ID, Key: v.Key, Name: v.Name, Type: v.ProjectTypeKey, URL: site.URL + "/issues/?jql=" + url.QueryEscape("project = "+quoteJQL(v.Key))})
	}
	return out, nil
}
func (s *Service) source(site Site, path, locator, jql string) Source {
	return Source{Provider: "Jira Cloud", Kind: "live_api", SiteID: site.ID, SiteURL: site.URL, URL: locator, APIPath: path, JQL: jql, RetrievedAt: s.now().UTC().Format(time.RFC3339)}
}

type rawIssue struct {
	ID     string `json:"id"`
	Key    string `json:"key"`
	Fields struct {
		Summary string `json:"summary"`
		Status  struct {
			Name           string
			StatusCategory struct{ Key, Name string } `json:"statusCategory"`
		} `json:"status"`
		IssueType struct{ Name string } `json:"issuetype"`
		Priority  struct{ Name string } `json:"priority"`
		Assignee  *struct {
			DisplayName string `json:"displayName"`
		} `json:"assignee"`
		Reporter *struct {
			DisplayName string `json:"displayName"`
		} `json:"reporter"`
		Project          struct{ Key, Name string } `json:"project"`
		Description      json.RawMessage            `json:"description"`
		Created, Updated string
		Labels           []string `json:"labels"`
	} `json:"fields"`
}

func mapIssue(raw rawIssue, site Site) (Issue, error) {
	if !issueKeyPattern.MatchString(raw.Key) || len(raw.Key) > 128 {
		return Issue{}, fail("invalid_response", "Jira returned an issue without a valid key.", 502)
	}
	f := raw.Fields
	labels := f.Labels
	if labels == nil {
		labels = []string{}
	}
	issue := Issue{ID: raw.ID, Key: raw.Key, Summary: f.Summary, Status: f.Status.Name, StatusCategory: f.Status.StatusCategory.Key, Type: f.IssueType.Name, Priority: f.Priority.Name, ProjectKey: f.Project.Key, ProjectName: f.Project.Name, Description: descriptionText(f.Description), Created: f.Created, Updated: f.Updated, Labels: labels, URL: site.URL + "/browse/" + url.PathEscape(raw.Key)}
	if f.Assignee != nil {
		issue.Assignee = f.Assignee.DisplayName
	}
	if f.Reporter != nil {
		issue.Reporter = f.Reporter.DisplayName
	}
	return issue, nil
}

type adfNode struct {
	Type    string    `json:"type"`
	Text    string    `json:"text"`
	Content []adfNode `json:"content"`
	Attrs   struct {
		Text      string `json:"text"`
		URL       string `json:"url"`
		ShortName string `json:"shortName"`
	} `json:"attrs"`
}

const richDescriptionNotice = "Some description content is available only in Jira. Open this issue in Jira to view it."

func descriptionText(raw json.RawMessage) string {
	if value := strings.TrimSpace(string(raw)); value == "" || value == "null" {
		return ""
	}
	var plain string
	if json.Unmarshal(raw, &plain) == nil {
		return plain
	}
	var node adfNode
	if json.Unmarshal(raw, &node) != nil || node.Type == "" {
		return richDescriptionNotice
	}
	var b strings.Builder
	partial := false
	write := func(text string) {
		const maxDescriptionBytes = 32768
		remaining := maxDescriptionBytes - b.Len()
		if len(text) > remaining {
			text = text[:remaining]
			for !utf8.ValidString(text) {
				text = text[:len(text)-1]
			}
			partial = true
		}
		b.WriteString(text)
	}
	var visit func(adfNode, int)
	visit = func(n adfNode, depth int) {
		if depth > 32 {
			partial = true
			return
		}
		switch n.Type {
		case "text":
			write(n.Text)
		case "mention", "status":
			if n.Attrs.Text == "" {
				partial = true
			} else {
				write(n.Attrs.Text)
			}
		case "emoji":
			text := n.Attrs.Text
			if text == "" {
				text = n.Attrs.ShortName
			}
			if text == "" {
				partial = true
			} else {
				write(text)
			}
		case "inlineCard", "blockCard", "embedCard":
			if n.Attrs.URL == "" {
				partial = true
			} else {
				write(n.Attrs.URL)
			}
		case "hardBreak":
			write("\n")
		case "rule":
			write("\n---\n")
		case "doc", "paragraph", "heading", "listItem", "codeBlock",
			"bulletList", "orderedList", "blockquote", "panel", "expand",
			"nestedExpand", "table", "tableRow", "tableCell", "tableHeader":
			// Containers contribute their children and structural separators.
		default:
			// Attachments and other unsupported nodes must not look absent.
			partial = true
		}
		for _, child := range n.Content {
			visit(child, depth+1)
		}
		switch n.Type {
		case "paragraph", "heading", "listItem", "codeBlock", "tableRow":
			write("\n")
		case "tableCell", "tableHeader":
			write("\t")
		}
	}
	visit(node, 0)
	// Preserve the actual text's indentation and interior blank lines.
	result := strings.Trim(b.String(), "\n")
	if strings.TrimSpace(result) == "" {
		result = ""
	}
	if partial {
		if result != "" {
			result += "\n\n"
		}
		result += richDescriptionNotice
	}
	return result
}
