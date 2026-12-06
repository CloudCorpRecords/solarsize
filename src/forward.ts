/**
 * solarsize core: a forwarding client for the hosted
 * MCP server at https://www.enerviapower.com/api/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://www.enerviapower.com/api/mcp
 * and may be replaced with the SOLARSIZE_MCP_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `solarsize error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://www.enerviapower.com/api/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/enerviapower-tools.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "description": "محاسبه ظرفیت باتری، توان اینورتر و تعداد پنل خورشیدی موردنیاز بر اساس لیست مصارف یا پیک بار. Calculate required battery capacity, inverter power and solar panel count for a backup or off-grid system.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "mode": {
          "type": "string",
          "enum": [
            "backup",
            "offgrid"
          ],
          "default": "backup",
          "description": "backup = برق اضطراری؛ offgrid = سیستم خورشیدی مستقل"
        },
        "appliances": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "name": {
                "type": "string",
                "description": "نام دستگاه"
              },
              "watts": {
                "type": "number",
                "description": "توان هر واحد بر حسب وات"
              },
              "quantity": {
                "type": "number",
                "description": "تعداد",
                "default": 1
              },
              "hoursPerDay": {
                "type": "number",
                "description": "ساعت کارکرد در شبانه‌روز (فقط حالت خورشیدی)"
              }
            },
            "required": [
              "watts"
            ]
          },
          "description": "لیست مصارف برقی"
        },
        "template": {
          "type": "string",
          "enum": [
            "apt_std",
            "apt_luxe",
            "villa",
            "office",
            "shop"
          ],
          "description": "به‌جای appliances می‌توان یک الگوی آماده انتخاب کرد"
        },
        "peakKW": {
          "type": "number",
          "description": "حداکثر توان مصرفی (kW). اگر appliances داده شود، خودکار محاسبه می‌شود"
        },
        "backupHours": {
          "type": "number",
          "default": 2,
          "description": "ساعات نیاز به بک‌آپ (حالت backup)"
        },
        "concurrencyPct": {
          "type": "number",
          "default": 45,
          "description": "ضریب همزمانی مصرف ٪ (حالت backup)"
        },
        "sunHours": {
          "type": "number",
          "default": 4,
          "description": "ساعات آفتابی موثر PSH در ماه کم‌تابش (حالت offgrid؛ تهران دی‌ماه ≈ 4)"
        },
        "autonomyDays": {
          "type": "number",
          "default": 1,
          "description": "روزهای خودکفایی (حالت offgrid)"
        },
        "panelEff": {
          "type": "number",
          "default": 80,
          "description": "راندمان سیستم ٪ (حالت offgrid؛ ۲۰٪ تلفات سیستم. حاشیه شارژ دوباره باتری و افت پنل جداگانه اعمال می‌شود)"
        },
        "panelW": {
          "type": "number",
          "default": 670,
          "description": "توان هر پنل خورشیدی (وات)؛ پنل‌های جینکو/ترینا ۶۲۵ تا ۷۴۰ وات"
        }
      }
    },
    "name": "calculate_bess_system"
  },
  {
    "description": "بر اساس نیاز محاسبه‌شده، محصولات مناسب انرویا پاور (اینورتر، باتری، پنل) را پیشنهاد می‌دهد. Suggest matching EnerviaPower products for the calculated system size. Accepts the same inputs as calculate_bess_system.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "mode": {
          "type": "string",
          "enum": [
            "backup",
            "offgrid"
          ],
          "default": "backup",
          "description": "backup = برق اضطراری؛ offgrid = سیستم خورشیدی مستقل"
        },
        "appliances": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "name": {
                "type": "string",
                "description": "نام دستگاه"
              },
              "watts": {
                "type": "number",
                "description": "توان هر واحد بر حسب وات"
              },
              "quantity": {
                "type": "number",
                "description": "تعداد",
                "default": 1
              },
              "hoursPerDay": {
                "type": "number",
                "description": "ساعت کارکرد در شبانه‌روز (فقط حالت خورشیدی)"
              }
            },
            "required": [
              "watts"
            ]
          },
          "description": "لیست مصارف برقی"
        },
        "template": {
          "type": "string",
          "enum": [
            "apt_std",
            "apt_luxe",
            "villa",
            "office",
            "shop"
          ],
          "description": "به‌جای appliances می‌توان یک الگوی آماده انتخاب کرد"
        },
        "peakKW": {
          "type": "number",
          "description": "حداکثر توان مصرفی (kW). اگر appliances داده شود، خودکار محاسبه می‌شود"
        },
        "backupHours": {
          "type": "number",
          "default": 2,
          "description": "ساعات نیاز به بک‌آپ (حالت backup)"
        },
        "concurrencyPct": {
          "type": "number",
          "default": 45,
          "description": "ضریب همزمانی مصرف ٪ (حالت backup)"
        },
        "sunHours": {
          "type": "number",
          "default": 4,
          "description": "ساعات آفتابی موثر PSH در ماه کم‌تابش (حالت offgrid؛ تهران دی‌ماه ≈ 4)"
        },
        "autonomyDays": {
          "type": "number",
          "default": 1,
          "description": "روزهای خودکفایی (حالت offgrid)"
        },
        "panelEff": {
          "type": "number",
          "default": 80,
          "description": "راندمان سیستم ٪ (حالت offgrid؛ ۲۰٪ تلفات سیستم. حاشیه شارژ دوباره باتری و افت پنل جداگانه اعمال می‌شود)"
        },
        "panelW": {
          "type": "number",
          "default": 670,
          "description": "توان هر پنل خورشیدی (وات)؛ پنل‌های جینکو/ترینا ۶۲۵ تا ۷۴۰ وات"
        }
      }
    },
    "name": "suggest_products"
  },
  {
    "description": "فهرست الگوهای آماده مصرف (آپارتمان، ویلا، دفتر، فروشگاه) به همراه دستگاه‌ها. List the built-in load profiles the calculator can start from.",
    "inputSchema": {
      "type": "object",
      "properties": {}
    },
    "name": "list_load_templates"
  },
  {
    "description": "کاتالوگ محصولات انرویا پاور (ذخیره‌سازها، اینورترها، نیروگاه‌های قابل حمل). Return the EnerviaPower product catalog (storage, inverters, portable).",
    "inputSchema": {
      "type": "object",
      "properties": {}
    },
    "name": "list_products"
  },
  {
    "description": "جست‌وجو در مقاله‌های آموزشی انرویا پاور (برق خورشیدی، باتری LiFePO4، برق اضطراری، اینورتر). Search the EnerviaPower knowledge base (Persian articles on solar, LiFePO4 batteries, backup power, inverters). Returns title, URL, excerpt and date; an empty query returns the newest articles.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "query": {
          "type": "string",
          "description": "عبارت جست‌وجو (فارسی یا انگلیسی)"
        },
        "limit": {
          "type": "number",
          "default": 5,
          "description": "حداکثر تعداد نتیجه (۱ تا ۲۰)"
        }
      }
    },
    "name": "search_articles"
  },
  {
    "description": "نشانی، تلفن، ساعات کاری و لینک ثبت درخواست خدمات (نصب، بازدید، تعمیر، گارانتی) انرویا پاور. EnerviaPower addresses, phone numbers, opening hours and the service-request / warranty URLs.",
    "inputSchema": {
      "type": "object",
      "properties": {}
    },
    "name": "get_contact_info"
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `solarsize error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class SolarsizeClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).SOLARSIZE_MCP_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "solarsize", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): SolarsizeClient {
  return new SolarsizeClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new SolarsizeClient(deps).callTool(name, args);
}
