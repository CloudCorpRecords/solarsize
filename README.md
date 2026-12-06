# solarsize

Solar and battery sizing for Iran: BESS calculator, product picks, load templates, guides, contacts. solarsize is a local forwarding client for the hosted MCP service at www.enerviapower.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back.

## The tools

- **`calculate_bess_system`** — محاسبه ظرفیت باتری، توان اینورتر و تعداد پنل خورشیدی موردنیاز بر اساس لیست مصارف یا پیک بار.
- **`suggest_products`** — بر اساس نیاز محاسبه‌شده، محصولات مناسب انرویا پاور (اینورتر، باتری، پنل) را پیشنهاد می‌دهد.
- **`list_load_templates`** — فهرست الگوهای آماده مصرف (آپارتمان، ویلا، دفتر، فروشگاه) به همراه دستگاه‌ها.
- **`list_products`** — کاتالوگ محصولات انرویا پاور (ذخیره‌سازها، اینورترها، نیروگاه‌های قابل حمل).
- **`search_articles`** — جست‌وجو در مقاله‌های آموزشی انرویا پاور (برق خورشیدی، باتری LiFePO4، برق اضطراری، اینورتر).
- **`get_contact_info`** — نشانی، تلفن، ساعات کاری و لینک ثبت درخواست خدمات (نصب، بازدید، تعمیر، گارانتی) انرویا پاور.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/solarsize mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "solarsize": {
      "command": "npx",
      "args": ["-y", "@reneturcios/solarsize", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/solarsize
docker run --rm ghcr.io/cloudcorprecords/solarsize calculate_bess_system '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
solarsize calculate_bess_system '{}'
solarsize suggest_products '{}'
solarsize --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `SOLARSIZE_MCP_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://www.enerviapower.com/api/mcp`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so solarsize sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `solarsize error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The full captured surface is 6 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.
