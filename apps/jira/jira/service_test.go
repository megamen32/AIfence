package jira

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/airlockrun/agentsdk/testutil"
	"github.com/airlockrun/agentsdk/wire"
)

const siteID = "7cda4121-21ba-4819-95f7-f62641038dda"
const sitesJSON = `[{"id":"7cda4121-21ba-4819-95f7-f62641038dda","name":"Airlock","url":"https://airlock-team.atlassian.net","scopes":["read:jira-work"]}]`

type fakeGateway struct {
	calls   []Request
	respond func(Request) ([]byte, error)
}

func (g *fakeGateway) Request(_ context.Context, r Request) ([]byte, error) {
	g.calls = append(g.calls, r)
	if r.Path == "/oauth/token/accessible-resources" {
		return []byte(sitesJSON), nil
	}
	return g.respond(r)
}
func userContext(t *testing.T) context.Context {
	t.Helper()
	u := wire.CallerUser{ID: "00000000-0000-0000-0000-000000000001", PlatformMember: true}
	return testutil.WithCaller(t.Context(), wire.Caller{Kind: "user", Access: wire.AccessUser, User: &u, Initiator: &u, Origin: wire.CallerOrigin{Interface: "http", Execution: "request"}})
}
func service(g Gateway) *Service {
	return NewService(g, func() time.Time { return time.Date(2026, 12, 12, 0, 0, 0, 0, time.UTC) })
}

func TestBuildJQLQuotesUserInput(t *testing.T) {
	q, err := BuildJQL(SearchInput{Project: `AIR" OR project = "SECRET`, Text: `checkout "pay" \\ now`, Status: "open"})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(q, `project = "AIR\" OR project = \"SECRET"`) {
		t.Fatalf("project escaping: %q", q)
	}
	if !strings.Contains(q, `statusCategory != "Done"`) || !strings.HasSuffix(q, "ORDER BY updated DESC, key ASC") {
		t.Fatalf("query: %s", q)
	}
	if _, err := BuildJQL(SearchInput{Text: "x\ny"}); err == nil {
		t.Fatal("control characters accepted")
	}
	if _, err := BuildJQL(SearchInput{Status: "unexpected"}); err == nil {
		t.Fatal("unknown status accepted")
	}
	if _, err := BuildJQL(SearchInput{Text: strings.Repeat("x", 251)}); err == nil {
		t.Fatal("oversized search accepted")
	}
}

func TestSearchUsesEnhancedSearchAndCursor(t *testing.T) {
	g := &fakeGateway{}
	g.respond = func(r Request) ([]byte, error) {
		if r.Method != "POST" || r.Path != "/ex/jira/"+siteID+"/rest/api/3/search/jql" {
			t.Fatalf("wrong API: %+v", r)
		}
		b, _ := json.Marshal(r.Body)
		var body map[string]any
		if err := json.Unmarshal(b, &body); err != nil {
			t.Fatal(err)
		}
		if body["nextPageToken"] != "cursor-one" || body["maxResults"] != float64(25) {
			t.Fatalf("cursor lost: %s", b)
		}
		fields := body["fields"].([]any)
		if len(fields) < 8 {
			t.Fatalf("fields missing: %s", b)
		}
		return []byte(`{"issues":[{"id":"10001","key":"AIR-7","fields":{"summary":"Improve checkout","status":{"name":"In Progress","statusCategory":{"key":"indeterminate","name":"In Progress"}},"project":{"key":"AIR","name":"Airlock"},"assignee":null,"labels":["checkout"]}}],"nextPageToken":"cursor-two","isLast":false}`), nil
	}
	result, err := service(g).SearchIssues(userContext(t), SearchInput{NextPageToken: "cursor-one", Limit: 25})
	if err != nil {
		t.Fatal(err)
	}
	if result.NextPageToken != "cursor-two" || result.IsLast || len(result.Issues) != 1 {
		t.Fatalf("pagination lost: %+v", result)
	}
	issue := result.Issues[0]
	if issue.URL != "https://airlock-team.atlassian.net/browse/AIR-7" || issue.Assignee != "" || issue.StatusCategory != "indeterminate" {
		t.Fatalf("mapped issue: %+v", issue)
	}
	if result.Source.Kind != "live_api" || result.Source.RetrievedAt != "2026-12-12T00:00:00Z" {
		t.Fatalf("source: %+v", result.Source)
	}
}
func TestSearchRejectsRepeatedCursor(t *testing.T) {
	g := &fakeGateway{respond: func(Request) ([]byte, error) {
		return []byte(`{"issues":[],"nextPageToken":"same","isLast":false}`), nil
	}}
	if _, err := service(g).SearchIssues(userContext(t), SearchInput{NextPageToken: "same"}); err == nil {
		t.Fatal("repeated cursor accepted")
	}
}
func TestSearchMissingFieldsAndEmpty(t *testing.T) {
	for _, body := range []string{`{"issues":[],"isLast":true}`, `{"issues":[{"id":"1","key":"AIR-1","fields":{}}],"isLast":true}`} {
		t.Run(body, func(t *testing.T) {
			g := &fakeGateway{respond: func(Request) ([]byte, error) { return []byte(body), nil }}
			out, err := service(g).SearchIssues(userContext(t), SearchInput{})
			if err != nil {
				t.Fatal(err)
			}
			if !out.IsLast || out.Issues == nil {
				t.Fatalf("empty shape: %+v", out)
			}
		})
	}
}
func TestProjectsPaginateUsingReturnedCount(t *testing.T) {
	g := &fakeGateway{respond: func(r Request) ([]byte, error) {
		if !strings.Contains(r.Path, "startAt=10") {
			t.Fatalf("offset missing: %s", r.Path)
		}
		return []byte(`{"startAt":10,"maxResults":50,"total":13,"isLast":false,"values":[{"id":"10","key":"AIR","name":"Airlock"},{"id":"11","key":"WEB","name":"Website"}]}`), nil
	}}
	out, err := service(g).ListProjects(userContext(t), ProjectInput{StartAt: 10, Limit: 50})
	if err != nil {
		t.Fatal(err)
	}
	if out.NextStartAt == nil || *out.NextStartAt != 12 {
		t.Fatalf("next offset: %+v", out)
	}
	if out.Projects[0].URL != "https://airlock-team.atlassian.net/issues/?jql=project+%3D+%22AIR%22" {
		t.Fatalf("project link: %+v", out.Projects[0])
	}
}
func TestIssueParsesADFAndEscapesPath(t *testing.T) {
	g := &fakeGateway{respond: func(r Request) ([]byte, error) {
		if !strings.Contains(r.Path, "/rest/api/3/issue/AIR-7?") {
			t.Fatalf("path: %s", r.Path)
		}
		return []byte(`{"id":"7","key":"AIR-7","fields":{"summary":"Restore checkout","description":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Payment fails."}]},{"type":"paragraph","content":[{"type":"text","text":"Review the release."}]}]}}}`), nil
	}}
	out, err := service(g).GetIssue(userContext(t), IssueInput{Key: "air-7"})
	if err != nil {
		t.Fatal(err)
	}
	if out.Issue.Description != "Payment fails.\nReview the release." {
		t.Fatalf("ADF: %q", out.Issue.Description)
	}
	if _, err := service(g).GetIssue(userContext(t), IssueInput{Key: "../user"}); err == nil {
		t.Fatal("path traversal accepted")
	}
}

type fixedGateway struct {
	body  string
	calls int
}

func (g *fixedGateway) Request(context.Context, Request) ([]byte, error) {
	g.calls++
	return []byte(g.body), nil
}
func TestSiteSelectionEmptyMultipleAndUnauthorized(t *testing.T) {
	cases := []struct{ name, body, site, code string }{
		{"empty", "[]", "", "no_sites"},
		{"multiple", `[{"id":"7cda4121-21ba-4819-95f7-f62641038dda","name":"Airlock","url":"https://airlock.atlassian.net","scopes":["read:jira-work"]},{"id":"7cda4121-21ba-4819-95f7-f62641038ddb","name":"Website","url":"https://website.atlassian.net","scopes":["read:jira-work"]}]`, "", "site_required"},
		{"unauthorized", sitesJSON, "7cda4121-21ba-4819-95f7-f62641038ddb", "site_forbidden"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := service(&fixedGateway{body: tc.body}).SearchIssues(userContext(t), SearchInput{SiteID: tc.site})
			if err == nil || ErrorCode(err) != tc.code {
				t.Fatalf("want %s, got %v", tc.code, err)
			}
		})
	}
}
func TestServiceRequiresHumanUser(t *testing.T) {
	ctx := testutil.WithCaller(t.Context(), wire.Caller{Kind: "application", Access: wire.AccessAdmin, Origin: wire.CallerOrigin{Interface: "application", Execution: "background"}})
	g := &fixedGateway{body: sitesJSON}
	if _, err := service(g).ListSites(ctx); err == nil || ErrorCode(err) != "user_required" {
		t.Fatalf("auth: %v", err)
	}
	if g.calls != 0 {
		t.Fatal("upstream called without human user")
	}
}
func TestToolsAndServiceReturnSameResult(t *testing.T) {
	g := &fakeGateway{respond: func(Request) ([]byte, error) {
		return []byte(`{"issues":[{"id":"7","key":"AIR-7","fields":{"summary":"Improve checkout"}}],"isLast":true}`), nil
	}}
	svc := service(g)
	got, err := NewTools(svc).Search(userContext(t), SearchInput{})
	if err != nil {
		t.Fatal(err)
	}
	want, err := svc.SearchIssues(userContext(t), SearchInput{})
	if err != nil {
		t.Fatal(err)
	}
	gb, _ := json.Marshal(got)
	wb, _ := json.Marshal(want)
	if string(gb) != string(wb) {
		t.Fatalf("tool differs from service:\n%s\n%s", gb, wb)
	}
}

func TestDescriptionTextPreservesRichContent(t *testing.T) {
	tests := []struct{ name, raw, want string }{
		{"mention", `{"type":"doc","content":[{"type":"paragraph","content":[{"type":"mention","attrs":{"text":"@Riley"}}]}]}`, "@Riley"},
		{"smart link", `{"type":"doc","content":[{"type":"paragraph","content":[{"type":"inlineCard","attrs":{"url":"https://jira.example.test/browse/AIR-42"}}]}]}`, "https://jira.example.test/browse/AIR-42"},
		{"emoji text", `{"type":"doc","content":[{"type":"paragraph","content":[{"type":"emoji","attrs":{"text":"👍","shortName":":thumbsup:"}}]}]}`, "👍"},
		{"emoji name", `{"type":"doc","content":[{"type":"paragraph","content":[{"type":"emoji","attrs":{"shortName":":custom:"}}]}]}`, ":custom:"},
		{"code indentation", `{"type":"doc","content":[{"type":"codeBlock","content":[{"type":"text","text":"if paid:\n    ship()\n\nnext()"}]}]}`, "if paid:\n    ship()\n\nnext()"},
		{"empty document", `{"type":"doc","content":[]}`, ""},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if got := descriptionText(json.RawMessage(tc.raw)); got != tc.want {
				t.Fatalf("description: got %q; want %q", got, tc.want)
			}
		})
	}
	for _, raw := range []string{
		`{"type":"doc","content":[{"type":"mediaSingle","content":[{"type":"media","attrs":{"id":"attachment","type":"file"}}]}]}`,
		`{"type":"doc","content":[{"type":"paragraph","content":[{"type":"inlineCard","attrs":{"data":{"name":"Resource"}}}]}]}`,
	} {
		if got := descriptionText(json.RawMessage(raw)); !strings.Contains(got, "Open this issue in Jira") {
			t.Fatalf("nonempty unsupported description reported empty: %q", got)
		}
	}
}
