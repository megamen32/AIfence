package handlers

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"agent/jira"
	"github.com/airlockrun/agentsdk/testutil"
	"github.com/airlockrun/agentsdk/wire"
)

type gatewayFixture struct {
	calls      []jira.Request
	searchBody string
}

func (g *gatewayFixture) Request(_ context.Context, r jira.Request) ([]byte, error) {
	g.calls = append(g.calls, r)
	switch {
	case r.Path == "/oauth/token/accessible-resources":
		return []byte(`[{"id":"7cda4121-21ba-4819-95f7-f62641038dda","name":"Airlock","url":"https://airlock-team.atlassian.net","scopes":["read:jira-work"]}]`), nil
	case strings.Contains(r.Path, "project/search"):
		return []byte(`{"startAt":0,"isLast":true,"values":[{"key":"AIR","name":"Airlock"}]}`), nil
	case strings.Contains(r.Path, "/issue/"):
		return []byte(`{"key":"AIR-7","fields":{"summary":"Improve <checkout>","description":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Review the release."}]}]}}}`), nil
	default:
		if g.searchBody != "" {
			return []byte(g.searchBody), nil
		}
		return []byte(`{"isLast":false,"nextPageToken":"cursor+two","issues":[{"key":"AIR-7","fields":{"summary":"Improve <checkout>","status":{"name":"In Progress","statusCategory":{"key":"indeterminate"}}}}]}`), nil
	}
}
func ctx(t *testing.T) context.Context {
	u := wire.CallerUser{ID: "00000000-0000-0000-0000-000000000001", PlatformMember: true}
	return testutil.WithCaller(t.Context(), wire.Caller{Kind: "user", Access: wire.AccessUser, User: &u, Initiator: &u, Origin: wire.CallerOrigin{Interface: "http", Execution: "request"}})
}
func fixedTime() time.Time { return time.Date(2026, 12, 12, 0, 0, 0, 0, time.UTC) }

func TestHomeClearFiltersPreservesSite(t *testing.T) {
	handler := New(jira.NewService(&gatewayFixture{}, fixedTime))
	request := httptest.NewRequest("GET", "/?site=7cda4121-21ba-4819-95f7-f62641038dda&q=checkout&project=AIR&status=done", nil).WithContext(ctx(t))
	recorder := httptest.NewRecorder()
	if err := handler.Home(recorder, request); err != nil {
		t.Fatal(err)
	}
	body := recorder.Body.String()
	if !strings.Contains(body, "Read-only Jira connection") || !strings.Contains(body, `href="/app?site=7cda4121-21ba-4819-95f7-f62641038dda"`) || !strings.Contains(body, "Clear filters") {
		t.Fatalf("missing connection label or site-preserving clear action: %s", body)
	}
}

func TestUIAndToolShareQueriesAndIssueResults(t *testing.T) {
	gateway := &gatewayFixture{}
	svc := jira.NewService(gateway, fixedTime)
	handler := New(svc)
	request := httptest.NewRequest("GET", "/search?project=AIR&q=checkout&status=in_progress", nil).WithContext(ctx(t))
	request.Header.Set("HX-Request", "true")
	recorder := httptest.NewRecorder()
	if err := handler.Search(recorder, request); err != nil {
		t.Fatal(err)
	}
	html := recorder.Body.String()
	if !strings.Contains(html, "AIR-7") || !strings.Contains(html, "Improve &lt;checkout&gt;") || !strings.Contains(html, "https://airlock-team.atlassian.net/issues/?jql=") {
		t.Fatalf("missing/unsafe issue: %s", html)
	}
	if !strings.Contains(html, "next_page_token=cursor%2Btwo") {
		t.Fatalf("cursor not URL encoded: %s", html)
	}
	if !strings.Contains(html, "Issues in AIR") {
		t.Fatalf("missing selected project heading: %s", html)
	}
	uiBody, _ := json.Marshal(gateway.calls[len(gateway.calls)-1].Body)
	result, err := jira.NewTools(svc).Search(ctx(t), jira.SearchInput{Project: "AIR", Text: "checkout", Status: "in_progress", Limit: 30})
	if err != nil {
		t.Fatal(err)
	}
	toolBody, _ := json.Marshal(gateway.calls[len(gateway.calls)-1].Body)
	if string(uiBody) != string(toolBody) || !strings.Contains(html, result.Issues[0].Key) {
		t.Fatalf("UI/tool contract differs: %s / %s", uiBody, toolBody)
	}
	if recorder.Header().Get("Cache-Control") != "private, no-store" {
		t.Fatal("private response is cacheable")
	}
}
func TestIssueDetailEscapesUpstreamAndLinksSource(t *testing.T) {
	handler := New(jira.NewService(&gatewayFixture{}, fixedTime))
	request := httptest.NewRequest("GET", "/issue?key=AIR-7", nil).WithContext(ctx(t))
	recorder := httptest.NewRecorder()
	if err := handler.Issue(recorder, request); err != nil {
		t.Fatal(err)
	}
	body := recorder.Body.String()
	if strings.Contains(body, "Improve <checkout>") || !strings.Contains(body, "Review the release.") || !strings.Contains(body, "https://airlock-team.atlassian.net/browse/AIR-7") {
		t.Fatalf("detail: %s", body)
	}
}
func TestNoticeRejectsUnsafeActionURL(t *testing.T) {
	n := notice(&jira.Error{Code: "authorization_required", Message: "Connect Jira", ActionURL: "javascript:alert(1)"})
	if n.ActionURL != "" {
		t.Fatal("unsafe auth URL accepted")
	}
}

func TestEmptyIntermediatePageKeepsNextPageAction(t *testing.T) {
	gateway := &gatewayFixture{searchBody: `{"isLast":false,"nextPageToken":"continue","issues":[]}`}
	handler := New(jira.NewService(gateway, fixedTime))
	request := httptest.NewRequest("GET", "/search", nil).WithContext(ctx(t))
	request.Header.Set("HX-Request", "true")
	recorder := httptest.NewRecorder()
	if err := handler.Search(recorder, request); err != nil {
		t.Fatal(err)
	}
	body := recorder.Body.String()
	if !strings.Contains(body, "No issues on this page") || !strings.Contains(body, "Next page") || !strings.Contains(body, "next_page_token=continue") {
		t.Fatalf("empty page dropped pagination: %s", body)
	}
	if strings.Contains(body, "No issues match these filters") {
		t.Fatal("intermediate page claimed terminal emptiness")
	}
}
