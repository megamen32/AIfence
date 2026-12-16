package integrations

import (
	"context"
	"errors"
	"strings"
	"testing"

	"agent/jira"
	"github.com/airlockrun/agentsdk"
)

type connectionFixture struct {
	err   error
	calls int
	opts  agentsdk.RequestOpts
}

func (c *connectionFixture) Request(_ context.Context, opts agentsdk.RequestOpts) ([]byte, error) {
	c.calls++
	c.opts = opts
	if c.err != nil {
		return nil, c.err
	}
	return []byte(`{"isLast":true,"issues":[]}`), nil
}
func TestSDKPreservesRequestWithoutCredentials(t *testing.T) {
	c := &connectionFixture{}
	body, err := NewSDK(c).Request(t.Context(), jira.Request{Method: "POST", Path: "/ex/jira/site/rest/api/3/search/jql", Body: map[string]string{"jql": "project = AIR"}})
	if err != nil || len(body) == 0 {
		t.Fatal(err)
	}
	if c.opts.Method != "POST" || c.opts.Path != "/ex/jira/site/rest/api/3/search/jql" || c.opts.Headers["Authorization"] != "" {
		t.Fatalf("request: %+v", c.opts)
	}
}
func TestSDKErrorsAreSafeAndNeverRetry(t *testing.T) {
	cases := []struct {
		status int
		code   string
	}{{400, "invalid_query"}, {401, "authorization_required"}, {403, "forbidden"}, {404, "not_found"}, {429, "rate_limited"}, {503, "unavailable"}}
	for _, tc := range cases {
		t.Run(tc.code, func(t *testing.T) {
			c := &connectionFixture{err: &agentsdk.ConnectionHTTPError{StatusCode: tc.status, Source: agentsdk.ConnectionErrorSourceUpstream, Body: []byte("private-upstream-body")}}
			_, err := NewSDK(c).Request(t.Context(), jira.Request{Path: "/read"})
			if jira.ErrorCode(err) != tc.code || strings.Contains(err.Error(), "private-upstream-body") || c.calls != 1 {
				t.Fatalf("status %d: %v, calls %d", tc.status, err, c.calls)
			}
		})
	}
}
func TestSDKAuthUsesNativeActionURL(t *testing.T) {
	for _, actionURL := range []string{"", "https://auth.example.test/continue"} {
		c := &connectionFixture{err: &agentsdk.AuthRequiredError{Slug: "jira", ConnName: "Jira", AuthURL: actionURL}}
		_, err := NewSDK(c).Request(t.Context(), jira.Request{Path: "/read"})
		var got *jira.Error
		if !errors.As(err, &got) || got.ActionURL != actionURL {
			t.Fatalf("auth: %v", err)
		}
		if !strings.Contains(got.Message, "Airlock resource settings") {
			t.Fatalf("missing connection guidance: %s", got.Message)
		}
	}
}
func TestSDKHostBindingFailure(t *testing.T) {
	c := &connectionFixture{err: &agentsdk.ConnectionHTTPError{StatusCode: 409, Source: agentsdk.ConnectionErrorSourceHost, Code: "not_bound"}}
	_, err := NewSDK(c).Request(t.Context(), jira.Request{Path: "/read"})
	if jira.ErrorCode(err) != "connection_required" {
		t.Fatal(err)
	}
}
