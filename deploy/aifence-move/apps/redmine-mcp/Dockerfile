# Open-source Redmine MCP server (MIT, https://pypi.org/project/redmine-mcp-server/).
# legacy-per-user mode: every MCP request carries the caller's
# X-Redmine-API-Key header; Airlock injects it from its encrypted MCP credential.
FROM python:3.12-slim
RUN pip install --no-cache-dir redmine-mcp-server==2.23.0
# Local fix (Mac Redmine connection only): upstream _normalize_field_label
# strips every non-ASCII character, so Cyrillic custom-field names normalize
# to "" and can never match in name-keyed writes (upstream 2.23.0, no fix
# released yet). Keep Unicode word characters instead of dropping them.
RUN python - <<'EOF'
import re, pathlib
path = pathlib.Path("/usr/local/lib/python3.12/site-packages/redmine_mcp_server/_custom_fields.py")
source = path.read_text(encoding="utf-8")
old = 'return re.sub(r"[^a-z0-9]+", "", label.lower())'
new = 'return re.sub(r"[^\\w]+", "", label.lower(), flags=re.UNICODE)'
assert source.count(old) == 1, "unexpected _normalize_field_label body"
path.write_text(source.replace(old, new), encoding="utf-8")
EOF
ENV REDMINE_AUTH_MODE=legacy-per-user SERVER_HOST=0.0.0.0 SERVER_PORT=8000 AUTO_CLEANUP_ENABLED=false
RUN useradd -r -u 10001 mcp && mkdir -p /app/attachments && chown mcp /app/attachments
WORKDIR /app
USER mcp
EXPOSE 8000
CMD ["redmine-mcp-server"]
