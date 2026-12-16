# Implementation decisions

- The Analytics form stays mounted alongside the direct DOMBrowser viewer. Bind the `dombrowser` MCP resource. The browser and `read_site` resume the same app-local personal profile. Use the original HasData tools for measurements, not text matches on the page.

- Scope: standalone apps/google-trends in the external-demand worktree. No changes to AIfence core, Wordstat, main, global MCP settings, accounts, billing, or common infrastructure.
- Ready upstream: official HasData hosted Google Trends MCP. Its current endpoint is /mcp?apis=google_trends. The npm @hasdata/google-trends-mcp 1.0.1 wrapper used an older endpoint and interpolated the key into child argv, so the launcher uses its ready mcp-remote dependency directly at the verified 0.1.43 pin with an environment placeholder.
- Raw MCP on Mac is intentionally separate from normalized app tools. The launcher does not invent or rename provider tools. The typed service has stricter input and interpretation rules.
- Auth: owner-only ignored file for the raw launcher; native MCPAuthToken + shared resource + x-api-key injection for Airlock. No fake keys, no fallback to unauthenticated data calls, and no secrets in source or argv.
- Comparison: one source call for all terms. No per-term fetching, normalization, aggregation across calls, or retries. Request fingerprint and response comparison ID serve distinct purposes.
- Time: UTC, exact requested dates, default last 12 complete calendar months. Returned weekly labels are retained even when a bucket crosses a selected date boundary.
- Parser: supports MCP text/structured content, provider status/json envelopes, the documented geoMap shape, and tri-state quality flags. HTTP/provider errors are distinct from empty data. Numeric values outside 0–100 are rejected for indices, not clamped.
- Related queries: top index and rising growth are different measures. Breakout is a category even if extractedValue is numeric.
- UI redesign: chart-first research screen with compact comparison cards and filters, corporate/business DaisyUI themes, system fonts, and semantic series colors. Pointer, touch, and keyboard share one nearest-source-interval readout with every series. HTML axis labels retain a readable size at 375 px. Legend visibility is separate from deleting a future query term. The chart breaks lines on missing, unknown, partial, or censored observations; tooltips and the collapsed table retain their values and flags.
- Query state: editable filters are a draft. Each result embeds its immutable normalized request. A changed draft marks the existing result without renaming it. During a request controls are disabled; provider/validation errors retarget a separate feedback region and preserve the existing chart. Only the explicit submit button starts a source request; Enter in comparison/geo fields does not submit.
- Geography: 3,517 accepted HasData geo codes plus worldwide, matched to Russian labels from the Google Trends picker. The compact catalog is bundled into the same immutable JS asset, with no runtime geo lookup. Search renders at most 40 options; selection is explicit, with a Moscow-region alias that preserves the exact source labels. Provenance is recorded in validation/geo-catalog-provenance.json.
- Offline interaction QA: the opt-in Go renderer replays the previously saved real MCP payload into private HTML/assets and explicit quality-flag fixtures. An isolated Chromium context tests interactions without provider requests or the owner browser profile. Fixture renderers are not registered as HTTP routes.
- No persistence or background jobs are needed. No new orchestrator is introduced.
- Public method instructions forbid treating search interest as sales, market share, customers, or causal funnel evidence. Source material and private metrics are not embedded.
- Verification: offline fixtures cover protocol/envelope status, zero vs missing, censored values, unknown flags, partial intervals, common cohort means, regional payloads, Breakout, date validation, redaction, and one-call comparison behavior. One real source request was separately authorized and saved privately.

## UI redesign acceptance

The independent offline browser review passed 8 of 8 interaction checks with no page errors and no provider requests. Desktop 1440 px and mobile 375 px screenshots were reviewed; the desktop form is 206.5 px tall and the mobile axis labels remain 12 px. Final SDK build and the scoped project placeholder lint passed. The compact source/validation receipt is validation/ui-redesign.json. The live deployment and one final source-backed UI request are handled separately by the release operator.

## YC replica compatibility (2026-12-12)

- This candidate uses the published agentsdk v0.15.0 and Go1.26.12 for the new Airlock app-runtime.v5 replica.
- Existing native M1 and AIfence release locks remain unchanged.
- The same HasData service, typed tools and real data WebUI are preserved. No fabricated trends or token counters are introduced.
- Provider requests still require the caller-authorized native hasdata_google_trends binding.
- Native SDK update and build passed on2026-12-12: generated UI, all Go suites, compiled binary and offline runtime-v5 manifest. Live resource binding and provider readback are a separate deployment gate.
- Corrected the seven query-field description tags to the installed schema adapter; a canonical manifest regression failed before the fix and the full native build passed afterward.
