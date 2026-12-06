# Changelog

## 0.1.0 (2026-11-30)

- First release: a forwarding client for the hosted com.enerviapower/bess MCP server (v1.1.0). All captured tools are answered locally for tools/list, and every tools/call is forwarded upstream over a streamable-HTTP JSON-RPC session (initialize, notifications/initialized, tools/call, honouring the Mcp-Session-Id header when the upstream issues one).
- Tools: `calculate_bess_system`, `suggest_products`, `list_load_templates`, `list_products`, `search_articles`, `get_contact_info` — the full captured surface, 6 of 6 tools.
- Upstream results pass through verbatim, including the isError flag; upstream failures surface as `solarsize error:` text results.
- One bin serves the CLI (one subcommand per tool, plus `--version`) and the stdio MCP server (`mcp` subcommand). The registry record declares no headers on the remote, so no auth header is ever sent.
