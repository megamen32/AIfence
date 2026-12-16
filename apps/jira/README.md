# Jira for Airlock

A native Go SDK app for reading a connected Jira Cloud account. The same service
backs the backlog UI and four typed chat tools: `list_sites`, `list_projects`,
`search_issues`, and `get_issue`.

## Supported behavior

- Open issues load as soon as the caller has one authorized Jira site.
- Multiple sites require an explicit choice.
- Filter by project, free text, and status category; open an issue for its
  description, status, assignee, labels, and original Jira link. Description text
  preserves mentions, smart-link URLs, emoji, code indentation and blank lines;
  unsupported rich content is explicitly marked with guidance to open Jira.
- Issue search uses `POST /rest/api/3/search/jql` with `nextPageToken`.
  Project listing uses `GET /rest/api/3/project/search` with explicit offsets.
- A result contains one page, its exact query/source, and retrieval time.
  Current-page status counts are never presented as total backlog counts.
- Empty responses, permissions, authorization, invalid queries, rate limits and
  malformed upstream responses have distinct handling. There are no automatic
  retries, background refreshes, Jira writes, local token storage, or runtime
  fixture rows.

## Native connection

Register an approved Atlassian OAuth 2.0 (3LO) resource in Airlock and bind it to
the app's `jira` connection slot for the current user.

| Setting | Value |
|---|---|
| Base URL | `https://api.atlassian.com` |
| Authorization URL | `https://auth.atlassian.com/authorize` |
| Token URL | `https://auth.atlassian.com/oauth/token` |
| Scopes | `read:jira-work offline_access` |
| Authorization parameters | `audience=api.atlassian.com`, `prompt=consent` |
| Injection | Bearer |
| Binding | Per user |
| Callback | Exact callback URL supplied by Airlock |

Client credentials, consent, refresh tokens and access tokens are owned by the
native Airlock resource system. This app never reads credentials from an
environment variable or stores them in source, a database, or browser storage.
It discovers authorized sites on every operation through
`/oauth/token/accessible-resources`; the caller-supplied site must occur in that
response before a Jira API path is constructed.

## Build and verification

Go 1.26.12, published `agentsdk v0.15.0`, `goai v0.3.5`, runtime protocol v5.

```sh
go tool airlock build
```

This runs the version-matched SDK generation/build/test/manifest chain. Source
inputs are committed; generated templ, CSS, toolchain files and binaries are
ignored. Unit tests use explicit caller fixtures and mock upstream responses
only inside test files. They cover literal JQL escaping, pagination, absent
fields, ADF parsing, site selection, user ownership, API errors, safe rendering,
and matching UI/tool requests. Unit tests do not establish live Jira access.

The installed app must be checked through the native host's authenticated
resource binding, app request, tool invocation, and real chat path. Source can
be deployed before OAuth binding; that is deployment readiness only.

## Routes

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Backlog and filters |
| GET | `/search` | Filter/page fragment for HTMX, full page for ordinary navigation |
| GET | `/issue?site=...&key=...` | Issue details |

All routes and tools require app-user access. Every domain operation requires a
real human caller; application-owned work never substitutes the owner's identity.

## API sources

- [Jira enhanced search](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-search/)
- [Jira issues](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/)
- [Jira projects](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-projects/)
- [Atlassian OAuth 2.0 (3LO)](https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/)

Rich-text field references: [mentions](https://developer.atlassian.com/cloud/jira/platform/apis/document/nodes/mention/), [link cards](https://developer.atlassian.com/cloud/jira/platform/apis/document/nodes/inlineCard/), and [emoji](https://developer.atlassian.com/cloud/jira/platform/apis/document/nodes/emoji/).
