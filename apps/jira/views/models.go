package views

import (
	"net/url"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

type Site struct {
	ID, Name, URL string
}

type Project struct {
	Key, Name string
}

type Issue struct {
	Key, Summary, Status, StatusCategory, Type, Priority, Assignee, Updated, URL, Description, ProjectKey, ProjectName string
	Labels                                                                                                             []string
}

type Notice struct {
	Title, Message, ActionURL, ActionLabel string
}

type ResultsModel struct {
	Issues                                                []Issue
	Notice                                                *Notice
	SiteID, NextURL, SourceURL, RetrievedAt, JQL, Project string
	ToDoCount, InProgressCount, DoneCount                 int
	IsLast                                                bool
}

type Page struct {
	Sites                                          []Site
	SelectedSite, SiteName, Query, Project, Status string
	Projects                                       []Project
	Results                                        ResultsModel
}

type DetailModel struct {
	SiteID                          string
	Issue                           Issue
	Notice                          *Notice
	SourceURL, RetrievedAt, BackURL string
}

func issueURL(siteID, key string) string {
	return "/issue?" + url.Values{"site": {siteID}, "key": {key}}.Encode()
}

func siteURL(siteID string) string {
	if siteID == "" {
		return "/app"
	}
	return "/app?" + url.Values{"site": {siteID}}.Encode()
}

func backURL(value string) string {
	if strings.HasPrefix(value, "/") && !strings.HasPrefix(value, "//") {
		return value
	}
	return "/app"
}

func issueCount(n int) string {
	if n == 1 {
		return "1 issue"
	}
	return strconv.Itoa(n) + " issues"
}

func pageMaximum(model ResultsModel) int {
	if len(model.Issues) > 0 {
		return len(model.Issues)
	}
	return 1
}

func statusBarWidth(count, maximum int) string {
	if maximum < 1 || count < 0 {
		return "0"
	}
	if count > maximum {
		count = maximum
	}
	return strconv.FormatFloat(float64(count)*100/float64(maximum), 'f', 2, 64) + "%"
}

func statusBarTone(value string) string {
	if strings.Contains(value, "success") {
		return "text-success"
	}
	if strings.Contains(value, "info") {
		return "text-info"
	}
	return "text-base-content/50"
}

func statusClass(category string) string {
	switch strings.ToLower(strings.TrimSpace(category)) {
	case "done", "complete", "completed":
		return "issue-status issue-status-done"
	case "indeterminate", "in progress", "in_progress", "in-progress":
		return "issue-status issue-status-progress"
	default:
		return "issue-status issue-status-open"
	}
}

func personLabel(value string) string {
	if strings.TrimSpace(value) == "" {
		return "Unassigned"
	}
	return value
}

func initials(value string) string {
	parts := strings.Fields(strings.TrimSpace(value))
	if len(parts) == 0 {
		return "?"
	}
	first, _ := utf8.DecodeRuneInString(parts[0])
	result := string(first)
	if len(parts) > 1 {
		last, _ := utf8.DecodeRuneInString(parts[len(parts)-1])
		result += string(last)
	}
	return strings.ToUpper(result)
}

func parsedTime(value string) (time.Time, bool) {
	for _, layout := range []string{
		time.RFC3339Nano,
		"2006-01-02T15:04:05.000-0700",
		"2006-01-02T15:04:05-0700",
		"2006-01-02",
	} {
		if stamp, err := time.Parse(layout, value); err == nil {
			return stamp, true
		}
	}
	return time.Time{}, false
}

func dateLabel(value string) string {
	if stamp, ok := parsedTime(value); ok {
		return stamp.Format("Jan 2, 2006")
	}
	return value
}

func retrievedLabel(value string) string {
	if stamp, ok := parsedTime(value); ok {
		return stamp.UTC().Format("Jan 2, 15:04 UTC")
	}
	return value
}

func visibleLabels(labels []string) []string {
	if len(labels) > 3 {
		return labels[:3]
	}
	return labels
}

func projectLabel(issue Issue) string {
	if issue.ProjectName != "" {
		return issue.ProjectName
	}
	return issue.ProjectKey
}

func detailSource(model DetailModel) string {
	if model.Issue.URL != "" {
		return model.Issue.URL
	}
	return model.SourceURL
}
