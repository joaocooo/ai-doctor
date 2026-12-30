/**
 * Zero-dependency diagnostics & error lookup core for ai-doctor CLI & MCP Server.
 * Strictly read-only: never reads, logs, or transmits API keys or private credentials.
 */

const BASE_URL = "https://www.acyg.cc";
const UTM = "?utm_source=ai_doctor_cli&utm_medium=tool";

const RESTRICTED_COUNTRIES = new Set(["CN", "HK", "MO", "RU", "BY", "KP", "IR", "SY", "CU"]);

export const ERROR_KB = [
  {
    slug: "your-card-was-declined",
    code: "Your card was declined",
    patterns: [/your card was declined/i, /card[_\s-]?declined/i, /银行卡被拒|拒付/i],
    summary: "Stripe Radar blocked card BIN, mismatched IP/billing country, or rapid retry cooldown.",
    steps: [
      "Stop retrying immediately and cool down 6–24 hours to prevent permanent payment blacklisting.",
      "If using a real foreign credit card, match exit IP country to issuer bank in an extension-free incognito window.",
      "Switch away from blacklisted virtual cards to US Apple App Store gift-card billing or a card-free recharge.",
    ],
  },
  {
    slug: "card-does-not-support-this-type-of-purchase",
    code: "Your card does not support this type of purchase",
    patterns: [/does not support this type of purchase/i, /不支持此类交易/i],
    summary: "Card issuer/network blocks cross-border recurring subscription billing.",
    steps: [
      "Check banking app for international online/recurring card-not-present controls.",
      "Abandon single-use prepaid virtual cards—IP swaps cannot override issuer blocks.",
      "Use US App Store gift-card balance inside the iOS app or switch to pay-as-you-go API credits.",
    ],
  },
  {
    slug: "unable-to-authenticate-payment-method",
    code: "We are unable to authenticate your payment method",
    patterns: [/unable to authenticate your payment method/i, /3ds/i],
    summary: "3D Secure challenge blocked by ad blockers, split proxy routing, or silent issuer decline.",
    steps: [
      "Disable ad/privacy extensions and retry once in clean Chrome/Safari incognito mode.",
      "Keep a single global proxy node active throughout 3DS callback (no split-tunneling).",
      "If no challenge popup appears at all, switch to US Apple gift-card billing.",
    ],
  },
  {
    slug: "openai-api-insufficient-quota-429",
    code: "Error 429: You exceeded your current quota",
    patterns: [/insufficient_quota/i, /exceeded your current quota/i],
    summary: "OpenAI Platform prepaid API balance is $0 (ChatGPT Plus web plans include $0 API credit).",
    steps: [
      "Check credit balance at platform.openai.com/settings/organization/billing/overview.",
      "Inspect Monthly Usage Hard/Soft Limits under Settings -> Limits.",
      "For terminal Codex coding, sign into Codex CLI via ChatGPT subscription OAuth instead of buying separate API credits.",
    ],
  },
  {
    slug: "openai-unable-to-verify-phone",
    code: "We couldn't verify your phone number",
    patterns: [/couldn['’]t verify your phone number/i, /verify your phone/i, /接码失败/i],
    summary: "OpenAI blocked a VoIP/public SMS number, dirty proxy IP, or rapid-resend cooldown.",
    steps: [
      "Wait 15–30 minutes if you clicked Send code more than 3 times.",
      "Switch to a clean low-share US/JP/SG proxy IP and fresh incognito browser.",
      "Use a dedicated carrier-grade US SMS number and input strictly 10 bare digits (no extra +1).",
    ],
  },
  {
    slug: "openai-unsupported-country",
    code: "OpenAI's services are not available in your country",
    patterns: [/openai.*not available in your country/i, /unsupported[_\s-]?country/i],
    summary: "Traffic to chatgpt.com or auth.openai.com exited from an unsupported country (e.g. Hong Kong).",
    steps: [
      "Pin proxy explicitly to US, Japan, Singapore, or Taiwan (never Hong Kong or auto-latency groups).",
      "Route chatgpt.com, openai.com, auth.openai.com, and oaiusercontent.com through the exact same node.",
      "Disable IPv6 leaks and clear openai.com/chatgpt.com cookies.",
    ],
  },
  {
    slug: "chatgpt-unusual-activity-detected",
    code: "Unusual activity has been detected",
    patterns: [/unusual activity/i, /异常活动/i],
    summary: "Sentinel anti-abuse flagged crowded VPN IP, conflicting extensions, or system clock skew.",
    steps: [
      "Test in an extension-free incognito tab to rule out third-party scripts/translators.",
      "Switch to a low-share native exit node in a single region.",
      "Ensure OS system clock and timezone are automatically synced.",
    ],
  },
  {
    slug: "chatgpt-silent-downgrade-pow",
    code: "ChatGPT PoW difficulty high / Silent Downgrade",
    patterns: [/downgrade|降智|pow/i],
    summary: "Dirty shared exit IP caused Sentinel to quietly route chats to a weaker model and block tools.",
    steps: [
      "Verify in a fresh chat by requesting live web search + Python code execution (don't ask model version).",
      "Pin a clean low-share native node (US/JP/SG/TW) and avoid auto-switching proxy groups.",
      "Clear chatgpt.com site data or sign into a fresh incognito window.",
    ],
  },
  {
    slug: "chatgpt-access-denied-1020",
    code: "Error 1020 / Access Denied (Cloudflare)",
    patterns: [/error\s*1020|access denied.*cloudflare|turnstile/i],
    summary: "Cloudflare WAF blocked a flagged datacenter IP or abnormal browser fingerprint.",
    steps: [
      "Switch off flagged budget cloud/datacenter exit IPs (or add Cloudflare WARP outbound on self-hosted VPS).",
      "Use standard Chrome/Edge/Safari with cookies enabled and anti-fingerprint extensions off.",
      "Check official OpenAI status before retrying.",
    ],
  },
  {
    slug: "chatgpt-something-went-wrong-generate",
    code: "Something went wrong. If this issue persists please contact us",
    patterns: [/something went wrong/i],
    summary: "OpenAI partial hiccup, oversized/corrupted thread, or translation extension breaking SSE stream.",
    steps: [
      "Check live OpenAI status first.",
      "Open a brand-new blank chat with a short prompt to rule out thread corruption.",
      "Disable live bilingual page translation extensions on chatgpt.com and hard-reload.",
    ],
  },
  {
    slug: "claude-account-disabled",
    code: "Your account has been disabled after an automatic review",
    patterns: [/account has been disabled/i, /claude.*封号|封禁/i],
    summary: "Anthropic automated risk engine disabled the account (shared IP, region hopping, or card trigger).",
    steps: [
      "Submit one factual personal-use appeal via the link in Anthropic's email and check automatic refund status.",
      "Do NOT immediately re-register on the same IP/browser/card (high chain-ban risk).",
      "For Claude Code / Cursor / Windsurf coding, move to an Anthropic-compatible pay-as-you-go API relay.",
    ],
  },
  {
    slug: "claude-organization-disabled",
    code: "This organization has been disabled",
    patterns: [/organization has been disabled/i],
    summary: "Anthropic Console API organization suspended; all keys under it are revoked.",
    steps: [
      "Stop automated retries immediately and check Trust & Safety email/Help chat for unused balance refund.",
      "Repoint ANTHROPIC_BASE_URL and ANTHROPIC_AUTH_TOKEN to a reliable API relay to resume coding fast.",
    ],
  },
  {
    slug: "claude-429-rate-limit-exceeded",
    code: "Error 429: rate_limit_error",
    patterns: [/rate_limit_error|claude.*429/i],
    summary: "Exceeded per-minute RPM or input token rate (common on Tier 1 with large repos).",
    steps: [
      "Pause for the retry-after window instead of rapid retries.",
      "Run /compact or /clear in Claude Code and exclude node_modules/dist via .claudeignore.",
      "Reduce concurrent subagents or upgrade tier / switch to a high-concurrency API pool.",
    ],
  },
  {
    slug: "claude-529-overloaded-error",
    code: "Error 529: overloaded_error",
    patterns: [/overloaded_error|\b529\b/i],
    summary: "Anthropic cluster capacity spike—NOT an account ban.",
    steps: [
      "Check status.claude.com to confirm elevated load.",
      "Wait 1–3 minutes with exponential backoff; do NOT rotate keys or hop VPN countries.",
      "Temporarily switch to an alternate model if urgent.",
    ],
  },
  {
    slug: "claude-app-unavailable-region",
    code: "Claude is currently unavailable in your region",
    patterns: [/unavailable in your region/i],
    summary: "Exit IP or leaked auth subdomain landed outside Anthropic supported regions.",
    steps: [
      "Pin native US/JP/SG/EU exit (never Hong Kong).",
      "Route claude.ai, anthropic.com, and statsigapi.net through the same exit node and clear cookies.",
    ],
  },
  {
    slug: "claude-desktop-device-check-failed",
    code: "Claude Desktop / Claude Code login loop or device check failed",
    patterns: [/login loop|device check|claude.*fetch failed|econnrefused|etimedout/i],
    summary: "Desktop app or Node.js CLI bypassed browser-only proxy settings, or stale ~/.claude cache.",
    steps: [
      "Enable system-wide TUN/Enhanced Mode in your proxy client or export HTTPS_PROXY in your shell.",
      "Clear stale Claude Desktop cache / ~/.claude session credentials and complete OAuth in an extension-free browser.",
      "Or configure ANTHROPIC_BASE_URL + key directly for CLI usage.",
    ],
  },
  {
    slug: "gemini-not-available-in-country",
    code: "Gemini isn't currently supported in your country",
    patterns: [/gemini.*supported in your country|gemini.*地区/i],
    summary: "Underlying Google Account Country or legacy payment profile is still locked to an unsupported region.",
    steps: [
      "Verify your associated country at policies.google.com/terms (bottom of page).",
      "Remove unsupported country profiles under pay.google.com or use a clean US personal Gmail.",
      "Route google.com, googleapis.com, and gemini.google.com through one fixed supported exit with IPv6 off.",
    ],
  },
  {
    slug: "gemini-429-resource-exhausted",
    code: "429 RESOURCE_EXHAUSTED (Gemini API)",
    patterns: [/resource_exhausted/i],
    summary: "Gemini API free/project RPM, TPM, or daily RPD quota exhausted.",
    steps: [
      "Check AI Studio -> Rate Limits to see if reset is 1 minute or midnight Pacific Time.",
      "Add exponential backoff and route light prompts to Flash models.",
      "Note: consumer Gemini Ultra subscriptions are billed separately from Google Cloud / AI Studio API.",
    ],
  },
  {
    slug: "cursor-claude-connection-failed",
    code: "Connection failed / Unable to reach the model provider",
    patterns: [/connection failed|unable to reach the model provider/i],
    summary: "Cursor HTTP/2 proxy conflict, wrong Base URL suffix (/v1), or two proxy clients fighting over ports.",
    steps: [
      "In Cursor Settings, change HTTP Compatibility Mode from HTTP/2 to HTTP/1.1 and restart.",
      "Ensure only ONE proxy client runs (never double-enable conflicting TUN/proxy apps).",
      "Verify exact Base URL syntax (Anthropic omits /v1/messages; OpenAI-compatible ends in /v1).",
    ],
  },
  {
    slug: "apple-id-locked-or-store-unavailable",
    code: "Your Apple Account has been locked / Account not in this store",
    patterns: [/apple account has been locked|not in this store|apple id.*锁/i],
    summary: "Shared US Apple ID triggered Apple lock or storefront hasn't switched.",
    steps: [
      "NEVER sign into third-party Apple IDs in iPhone Settings -> iCloud (remote lock risk).",
      "Sign out and sign in strictly inside the App Store app -> avatar -> bottom Sign Out.",
      "Use a dedicated private US Apple ID with your own password/security questions.",
    ],
  },
];

async function fetchTimed(url, timeoutMs = 6000) {
  const start = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, redirect: "follow" });
    const elapsedMs = Date.now() - start;
    return { ok: res.ok, status: res.status, elapsedMs, res };
  } catch (err) {
    return { ok: false, status: 0, elapsedMs: Date.now() - start, error: err?.name === "AbortError" ? "timeout" : String(err?.message || err) };
  } finally {
    clearTimeout(timer);
  }
}

export function inspectEnvironment() {
  const proxyKeys = ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy", "NO_PROXY"];
  const aiKeys = ["OPENAI_BASE_URL", "ANTHROPIC_BASE_URL", "GEMINI_API_BASE_URL"];
  const secretKeys = ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "GEMINI_API_KEY"];

  const proxies = {};
  for (const k of proxyKeys) {
    if (process.env[k]) proxies[k] = process.env[k];
  }
  const customEndpoints = {};
  for (const k of aiKeys) {
    if (process.env[k]) customEndpoints[k] = process.env[k];
  }
  const credentialsPresent = {};
  for (const k of secretKeys) {
    credentialsPresent[k] = Boolean(process.env[k]);
  }
  return {
    nodeVersion: process.version,
    platform: process.platform,
    proxies,
    hasTerminalProxy: Object.keys(proxies).some((k) => k.toLowerCase() !== "no_proxy"),
    customEndpoints,
    credentialsPresent,
  };
}

export async function checkOfficialStatus() {
  const [oa, cl, gm] = await Promise.all([
    fetchTimed("https://status.openai.com/api/v2/status.json", 6500).then(async (r) => {
      if (!r.ok) return { provider: "OpenAI", reachable: false, state: "unreachable", detail: r.error || `HTTP ${r.status}`, latencyMs: r.elapsedMs, url: "https://status.openai.com/" };
      const j = await r.res.json();
      return { provider: "OpenAI", reachable: true, state: j?.status?.indicator || "none", detail: j?.status?.description || "Operational", latencyMs: r.elapsedMs, url: "https://status.openai.com/" };
    }),
    fetchTimed("https://status.claude.com/api/v2/status.json", 6500).then(async (r) => {
      if (!r.ok) return { provider: "Anthropic / Claude", reachable: false, state: "unreachable", detail: r.error || `HTTP ${r.status}`, latencyMs: r.elapsedMs, url: "https://status.claude.com/" };
      const j = await r.res.json();
      return { provider: "Anthropic / Claude", reachable: true, state: j?.status?.indicator || "none", detail: j?.status?.description || "Operational", latencyMs: r.elapsedMs, url: "https://status.claude.com/" };
    }),
    fetchTimed("https://www.google.com/appsstatus/dashboard/incidents.json", 6500).then(async (r) => {
      if (!r.ok) return { provider: "Google Gemini", reachable: false, state: "unreachable", detail: r.error || `HTTP ${r.status}`, latencyMs: r.elapsedMs, url: "https://www.google.com/appsstatus/dashboard/" };
      const arr = await r.res.json();
      const active = (Array.isArray(arr) ? arr : []).filter((x) => !x?.end && `${x?.service_name || ""} ${x?.external_desc || ""}`.toLowerCase().includes("gemini"));
      return {
        provider: "Google Gemini",
        reachable: true,
        state: active.length ? "minor" : "none",
        detail: active.length ? (active[0].external_desc || active[0].service_name) : "No active Gemini incidents",
        latencyMs: r.elapsedMs,
        url: "https://www.google.com/appsstatus/dashboard/",
      };
    }),
  ]);
  return { checkedAt: new Date().toISOString(), services: [oa, cl, gm], liveStatusPage: `${BASE_URL}/status/${UTM}` };
}

export async function checkConnectivityAndRegion() {
  const env = inspectEnvironment();
  const [traceRes, oaApi, clApi, gmApi] = await Promise.all([
    fetchTimed("https://www.cloudflare.com/cdn-cgi/trace", 5500).then(async (r) => {
      if (!r.ok) return { reachable: false, country: "UNKNOWN", colo: "UNKNOWN", error: r.error || `HTTP ${r.status}` };
      const txt = await r.res.text();
      const map = Object.fromEntries(txt.trim().split("\n").map((l) => l.split("=")).filter((kv) => kv.length === 2));
      return { reachable: true, country: map.loc || "UNKNOWN", colo: map.colo || "UNKNOWN", warp: map.warp || "off" };
    }),
    fetchTimed("https://api.openai.com/v1/models", 6000).then((r) => ({
      endpoint: "api.openai.com",
      reachable: r.status > 0 && r.status !== 403,
      httpStatus: r.status,
      latencyMs: r.elapsedMs,
      note: r.status === 401 ? "Reachable (auth required as expected)" : r.status === 403 ? "HTTP 403 — exit region or WAF likely blocked" : (r.error || `HTTP ${r.status}`),
    })),
    fetchTimed("https://api.anthropic.com/v1/messages", 6000).then((r) => ({
      endpoint: "api.anthropic.com",
      reachable: r.status > 0 && r.status !== 403,
      httpStatus: r.status,
      latencyMs: r.elapsedMs,
      note: (r.status === 401 || r.status === 405 || r.status === 400) ? "Reachable (auth/method expected)" : r.status === 403 ? "HTTP 403 — region or IP blocked by Anthropic" : (r.error || `HTTP ${r.status}`),
    })),
    fetchTimed("https://generativelanguage.googleapis.com/", 6000).then((r) => ({
      endpoint: "generativelanguage.googleapis.com",
      reachable: r.status > 0 && r.status !== 403,
      httpStatus: r.status,
      latencyMs: r.elapsedMs,
      note: (r.status === 404 || r.status === 401 || r.status === 200) ? "Reachable" : r.status === 403 ? "HTTP 403 — region blocked" : (r.error || `HTTP ${r.status}`),
    })),
  ]);

  const findings = [];
  if (RESTRICTED_COUNTRIES.has(traceRes.country)) {
    findings.push({
      severity: "high",
      issue: `Detected exit country "${traceRes.country}" is unsupported by OpenAI/Anthropic/Gemini.`,
      fixUrlEn: `${BASE_URL}/en/errors/openai-unsupported-country/${UTM}`,
      fixUrlZh: `${BASE_URL}/errors/openai-unsupported-country/${UTM}`,
    });
  }
  if (!oaApi.reachable || !clApi.reachable) {
    findings.push({
      severity: "high",
      issue: "Terminal cannot cleanly reach OpenAI or Anthropic APIs (proxy TUN mode or HTTPS_PROXY may be missing).",
      fixUrlEn: `${BASE_URL}/en/errors/claude-desktop-device-check-failed/${UTM}`,
      fixUrlZh: `${BASE_URL}/errors/claude-desktop-device-check-failed/${UTM}`,
    });
  }

  return {
    checkedAt: new Date().toISOString(),
    environment: env,
    egress: traceRes,
    endpoints: [oaApi, clApi, gmApi],
    findings,
    errorHubEn: `${BASE_URL}/en/errors/${UTM}`,
    errorHubZh: `${BASE_URL}/errors/${UTM}`,
  };
}

export function diagnoseError(queryText) {
  const q = String(queryText || "").trim();
  if (!q) {
    return {
      matched: false,
      message: "Provide an error string or HTTP code (e.g. 'Your card was declined', '529', 'account disabled').",
      directoryEn: `${BASE_URL}/en/errors/${UTM}`,
      directoryZh: `${BASE_URL}/errors/${UTM}`,
    };
  }
  const matches = ERROR_KB.filter((item) => item.patterns.some((re) => re.test(q)) || item.code.toLowerCase().includes(q.toLowerCase()) || item.slug.includes(q.toLowerCase()));
  if (!matches.length) {
    return {
      matched: false,
      query: q,
      message: "No exact pattern matched in local quick index. Search the full 30-error troubleshooting hub.",
      directoryEn: `${BASE_URL}/en/errors/${UTM}&q=${encodeURIComponent(q)}`,
      directoryZh: `${BASE_URL}/errors/${UTM}&q=${encodeURIComponent(q)}`,
    };
  }
  return {
    matched: true,
    query: q,
    matches: matches.slice(0, 3).map((m) => ({
      code: m.code,
      summary: m.summary,
      steps: m.steps,
      guideUrlEn: `${BASE_URL}/en/errors/${m.slug}/${UTM}`,
      guideUrlZh: `${BASE_URL}/errors/${m.slug}/${UTM}`,
    })),
  };
}
