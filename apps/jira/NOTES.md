# Jira application

- Bind the `dombrowser` MCP resource directly. The Jira tab and `read_site` use the site resolved by the existing per-user OAuth service. Each cloud ID has separate app-local profiles. Atlassian sign-in is independent; the four structured API tools retain read-only access.

- Owner: Jira implementation subagent in the YC video session, 2026-12-12.
- Base: upstream main `7a86071b538fa062762bf7a7e8cddc62dc3a3df2`.
- Branch: `task/yc-jira-20261212`.
- Worktree: `/home/roomhacker/worktrees/aifence/yc-jira-20261212`.
- Scope: only `apps/jira/`. Existing checkouts, shared inventory, platform, main and other applications remain owned by their current workers.
- Native Airlock SDK app: read-only Jira Cloud operations through one per-user OAuth 3LO connection. OAuth client credentials, tokens and refresh live in Airlock resources.
- UI and chat use the same domain service and typed results. No credentials, fixtures or substitute Jira records are included in runtime.
- The useful default screen is the open-issue backlog, newest updates first. Site choice is required only when the caller has several Jira sites.
- Exact API source and timestamps accompany successful responses. Pagination is explicit; a page is never described as the entire project.
- Source deployment and live provider acceptance are separate. OAuth binding and user authorization remain live prerequisites.

- Verified compatibility: Go 1.26.12, published agentsdk v0.15.0/goai v0.3.5, canonical runtime manifest v5. The SDK-managed AGENTS.md still mentions v4; its generated text is preserved, and the actual manifest protocol is asserted in tests.
- Use both SDK CLI tool declarations (cmd/air and cmd/airlock) with this SDK release; the native CLI repository check still requires cmd/air.
- Final native build evidence is in validation/yc-runtime-v5-build.json. Real provider, chat and browser acceptance remain separate deployment checks.
