package main

import (
	"agent/trends"
	"encoding/json"
	"github.com/airlockrun/agentsdk"
	"github.com/airlockrun/agentsdk/wire"
	"testing"
)

func TestOfflineManifestDeclaresPrivateTypedToolsAndHeaderAuth(t *testing.T) {
	m := newAgent().Manifest()
	if m.RuntimeProtocol != "airlock.app-runtime.v5" {
		t.Fatalf("YC replica requires app-runtime.v5, got %q", m.RuntimeProtocol)
	}
	if err := wire.CheckAppRuntimeProtocol(m.RuntimeProtocol); err != nil {
		t.Fatal(err)
	}
	if len(m.Apps) != 0 || len(m.MCPServers) != 2 || len(m.Tools) != 4 || len(m.SuggestedPrompts) != 3 {
		t.Fatal("missing declarations")
	}
	server := m.MCPServers[0]
	browser := m.MCPServers[1]
	if server.Slug == "dombrowser" {
		server, browser = browser, server
	}
	if browser.Slug != "dombrowser" || browser.URL != "https://dombrowser.bezrabotnyi.com/mcp" {
		t.Fatal("missing direct DOMBrowser connection")
	}
	if server.URL != trends.Endpoint || server.Slug != "hasdata_google_trends" || string(server.AuthMode) != string(agentsdk.MCPAuthToken) || string(server.BindingMode) != string(agentsdk.BindingShared) || string(server.AuthInjection.Type) != string(agentsdk.AuthInjectAPIKey) || server.AuthInjection.Name != "x-api-key" {
		t.Fatalf("MCP declaration mismatch: %#v", server)
	}
	wanted := map[string]bool{"compare_interest": true, "regional_interest": true, "related_queries": true, "read_site": true}
	for _, tool := range m.Tools {
		if !wanted[tool.Name] || string(tool.Access) != string(agentsdk.AccessUser) {
			t.Fatalf("unexpected tool %s/%s", tool.Name, tool.Access)
		}
		var schema map[string]any
		if err := json.Unmarshal(tool.OutputSchema, &schema); err != nil {
			t.Fatal(err)
		}
		properties, ok := schema["properties"].(map[string]any)
		if !ok {
			t.Fatal("missing output properties")
		}
		if tool.Name == "read_site" {
			if properties["nodes"] == nil {
				t.Fatal("browser nodes missing")
			}
			continue
		}
		for _, key := range []string{"request", "source"} {
			obj, ok := properties[key].(map[string]any)
			if !ok || obj["type"] != "object" {
				t.Fatalf("%s.%s must be an object", tool.Name, key)
			}
		}
	}
	for _, route := range m.Routes {
		if route.Path == "/" || route.Path == "/query" {
			if string(route.Access) != string(agentsdk.AccessUser) {
				t.Fatal("public app route")
			}
		}
	}
}

func TestToolInputDescriptionsAreDiscoverable(t *testing.T) {
	for _, tool := range newAgent().Manifest().Tools {
		if tool.Name == "read_site" {
			continue
		}
		var schema map[string]any
		if err := json.Unmarshal(tool.InputSchema, &schema); err != nil {
			t.Fatal(err)
		}
		properties, ok := schema["properties"].(map[string]any)
		if !ok {
			t.Fatalf("%s: missing input properties", tool.Name)
		}
		for _, name := range []string{"terms", "geo", "from", "to", "property", "category", "region"} {
			property, ok := properties[name].(map[string]any)
			if !ok {
				t.Fatalf("%s: missing parameter %s", tool.Name, name)
			}
			description, _ := property["description"].(string)
			if description == "" {
				t.Errorf("%s.%s: missing description for chat discovery", tool.Name, name)
			}
		}
	}
}
