package integrations

import (
	"context"
	"errors"

	"agent/jira"
	"github.com/airlockrun/agentsdk"
)

type ConnectionRequester interface {
	Request(context.Context, agentsdk.RequestOpts) ([]byte, error)
}
type SDK struct{ connection ConnectionRequester }

func NewSDK(connection ConnectionRequester) *SDK {
	if connection == nil {
		panic("jira: Airlock connection is required")
	}
	return &SDK{connection: connection}
}
func (s *SDK) Request(ctx context.Context, in jira.Request) ([]byte, error) {
	body, err := s.connection.Request(ctx, agentsdk.RequestOpts{Method: in.Method, Path: in.Path, Body: in.Body, Headers: map[string]string{"Accept": "application/json", "Content-Type": "application/json"}})
	if err == nil {
		return body, nil
	}
	if auth, ok := agentsdk.IsAuthRequired(err); ok {
		return nil, &jira.Error{Code: "authorization_required", Message: "Connect your Jira account in this app's Airlock resource settings to read its projects and issues.", Status: 401, ActionURL: auth.AuthURL}
	}
	var httpErr *agentsdk.ConnectionHTTPError
	if errors.As(err, &httpErr) {
		if httpErr.Source == agentsdk.ConnectionErrorSourceHost {
			switch httpErr.Code {
			case "not_bound":
				return nil, &jira.Error{Code: "connection_required", Message: "Select a Jira OAuth connection in this app's Airlock resource settings.", Status: 409}
			case "forbidden":
				return nil, &jira.Error{Code: "forbidden", Message: "Your account needs permission to use this Jira connection.", Status: 403}
			case "gateway_timeout":
				return nil, &jira.Error{Code: "timeout", Message: "Jira took too long to respond. Try again.", Status: 504}
			}
		}
		switch httpErr.StatusCode {
		case 400:
			return nil, &jira.Error{Code: "invalid_query", Message: "Jira could not run this search. Check the project and search text.", Status: 400}
		case 401:
			return nil, &jira.Error{Code: "authorization_required", Message: "Jira authorization expired or was revoked. Reconnect your Jira account in this app's Airlock resource settings.", Status: 401}
		case 403:
			return nil, &jira.Error{Code: "forbidden", Message: "Your Jira account cannot read this project or issue. Check its Jira permissions.", Status: 403}
		case 404:
			return nil, &jira.Error{Code: "not_found", Message: "This Jira issue or site was not found, or your account cannot view it.", Status: 404}
		case 429:
			return nil, &jira.Error{Code: "rate_limited", Message: "Jira's request limit was reached. Wait before trying again.", Status: 429}
		default:
			return nil, &jira.Error{Code: "unavailable", Message: "Jira is temporarily unavailable. Try again later.", Status: 502}
		}
	}
	if errors.Is(err, context.DeadlineExceeded) {
		return nil, &jira.Error{Code: "timeout", Message: "Jira took too long to respond. Try again.", Status: 504}
	}
	if errors.Is(err, context.Canceled) {
		return nil, &jira.Error{Code: "canceled", Message: "The Jira request was canceled.", Status: 499}
	}
	// Underlying transport text and response bodies may contain private content.
	return nil, &jira.Error{Code: "unavailable", Message: "The Jira connection could not complete this request. Check this app's Airlock resource settings.", Status: 502}
}
