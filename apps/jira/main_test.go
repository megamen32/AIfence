package main

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/airlockrun/agentsdk"
	"github.com/airlockrun/agentsdk/wire"
)

func TestOfflineManifestDeclaresJiraToolsAndUserOAuth(t *testing.T) {
	m := newAgent().Manifest()
	if err := wire.CheckAppRuntimeProtocol(m.RuntimeProtocol); err != nil {
		t.Fatal(err)
	}
	if m.RuntimeProtocol != "airlock.app-runtime.v5" {
		t.Fatalf("runtime protocol: %s", m.RuntimeProtocol)
	}
	if len(m.Apps) != 0 || len(m.MCPServers) != 1 || m.MCPServers[0].Slug != "dombrowser" || m.MCPServers[0].URL != "https://dombrowser.bezrabotnyi.com/mcp" || len(m.Tools) != 5 || len(m.SuggestedPrompts) != 3 {
		t.Fatal("missing tools or prompts")
	}
	expected := map[string]bool{"list_sites": true, "list_projects": true, "search_issues": true, "get_issue": true, "read_site": true}
	for _, tool := range m.Tools {
		if !expected[tool.Name] || string(tool.Access) != string(agentsdk.AccessUser) {
			t.Fatalf("tool: %s / %s", tool.Name, tool.Access)
		}
		delete(expected, tool.Name)
		var schema map[string]any
		if err := json.Unmarshal(tool.OutputSchema, &schema); err != nil {
			t.Fatal(err)
		}
		if schema["type"] != "object" {
			t.Fatalf("output must be an object: %s", tool.Name)
		}
		properties, ok := schema["properties"].(map[string]any)
		if !ok {
			t.Fatalf("output properties missing: %s", tool.Name)
		}
		key := "source"
		if tool.Name == "read_site" {
			key = "nodes"
		}
		if tool.Name == "list_sites" {
			key = "sites"
		}
		if properties[key] == nil {
			t.Fatalf("output field %s missing from %s", key, tool.Name)
		}
	}
	if len(expected) != 0 {
		t.Fatal("tool names missing")
	}
	b, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}
	text := string(b)
	for _, want := range []string{"https://api.atlassian.com", "https://auth.atlassian.com/authorize", "https://auth.atlassian.com/oauth/token", "read:jira-work", "offline_access", "per_user", "api.atlassian.com", "consent"} {
		if !strings.Contains(text, want) {
			t.Fatalf("manifest lost OAuth declaration %q", want)
		}
	}
	if strings.Contains(text, "write:jira") {
		t.Fatal("write scope declared")
	}
	for _, route := range m.Routes {
		if route.Path == "/" || route.Path == "/search" || route.Path == "/issue" {
			if string(route.Access) != string(agentsdk.AccessUser) {
				t.Fatalf("public route: %s", route.Path)
			}
		}
	}
}

func TestToolInputManifestIncludesGuidanceAndStatusChoices(t *testing.T) {
	for _, tool := range newAgent().Manifest().Tools {
		var input struct {
			Properties map[string]map[string]any `json:"properties"`
		}
		if err := json.Unmarshal(tool.InputSchema, &input); err != nil {
			t.Fatal(err)
		}
		for name, property := range input.Properties {
			description, _ := property["description"].(string)
			if strings.TrimSpace(description) == "" {
				t.Errorf("%s.%s lacks input guidance", tool.Name, name)
			}
		}
		if tool.Name == "search_issues" {
			status := input.Properties["status"]
			choices, _ := status["enum"].([]any)
			expected := []string{"open", "in_progress", "done", "all"}
			if len(choices) != len(expected) {
				t.Errorf("status choices missing: %v", choices)
			} else {
				for i, want := range expected {
					if choices[i] != want {
						t.Errorf("status choice %d: %v", i, choices[i])
					}
				}
			}
			if status["default"] != "open" {
				t.Errorf("status default missing: %v", status["default"])
			}
		}
		if limit, ok := input.Properties["limit"]; ok {
			if limit["minimum"] != float64(1) || limit["maximum"] != float64(100) {
				t.Errorf("%s page limit bounds missing: %v", tool.Name, limit)
			}
		}
	}
}
