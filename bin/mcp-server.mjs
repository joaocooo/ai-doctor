#!/usr/bin/env node
/**
 * Zero-dependency MCP Server (stdio JSON-RPC 2.0) for ai-doctor.
 * Works with Claude Code, Cursor, Windsurf, and Antigravity.
 */
import { checkConnectivityAndRegion, checkOfficialStatus, diagnoseError } from "../lib/core.mjs";

const TOOLS = [
  {
    name: "check_ai_connectivity",
    description: "Check local terminal proxy env vars (keys never exposed), Cloudflare egress country/region compliance, and reachability/latency to OpenAI, Anthropic, and Google Gemini APIs.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "check_ai_official_status",
    description: "Fetch real-time official operational status from OpenAI, Anthropic Claude, and Google Gemini public status endpoints to separate official outages from local proxy/account issues.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "diagnose_ai_error",
    description: "Match an exact AI error message or HTTP status code (e.g. 'Your card was declined', 'account has been disabled', '529 overloaded_error', '429 insufficient_quota', 'verify phone number') to root causes and a 4-step recovery checklist.",
    inputSchema: {
      type: "object",
      properties: {
        error_text: { type: "string", description: "Verbatim error message, HTTP code, or symptom description." },
      },
      required: ["error_text"],
      additionalProperties: false,
    },
  },
];

function sendMessage(msg, framed) {
  const json = JSON.stringify(msg);
  if (framed) {
    const bytes = Buffer.byteLength(json, "utf8");
    process.stdout.write(`Content-Length: ${bytes}\r\n\r\n${json}`);
  } else {
    process.stdout.write(json + "\n");
  }
}

async function handleRequest(req, framed) {
  if (!req || typeof req !== "object") return;
  const { id, method, params } = req;
  if (method === "notifications/initialized" || method === "initialized") return;

  try {
    if (method === "initialize") {
      sendMessage(
        {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: params?.protocolVersion || "2024-11-05",
            capabilities: { tools: {} },
            serverInfo: { name: "ai-doctor-mcp", version: "1.0.0" },
          },
        },
        framed
      );
      return;
    }
    if (method === "ping") {
      sendMessage({ jsonrpc: "2.0", id, result: {} }, framed);
      return;
    }
    if (method === "tools/list") {
      sendMessage({ jsonrpc: "2.0", id, result: { tools: TOOLS } }, framed);
      return;
    }
    if (method === "tools/call") {
      const name = params?.name;
      const args = params?.arguments || {};
      let payload;
      if (name === "check_ai_connectivity") payload = await checkConnectivityAndRegion();
      else if (name === "check_ai_official_status") payload = await checkOfficialStatus();
      else if (name === "diagnose_ai_error") payload = diagnoseError(args.error_text || "");
      else {
        sendMessage({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } }, framed);
        return;
      }
      sendMessage(
        {
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: JSON.stringify(payload, null, 2) }] },
        },
        framed
      );
      return;
    }
    if (id !== undefined) {
      sendMessage({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } }, framed);
    }
  } catch (err) {
    if (id !== undefined) {
      sendMessage({ jsonrpc: "2.0", id, error: { code: -32603, message: String(err?.message || err) } }, framed);
    }
  }
}

let buffer = Buffer.alloc(0);
process.stdin.on("data", (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  while (buffer.length > 0) {
    const str = buffer.toString("utf8");
    if (str.startsWith("Content-Length:")) {
      const headerEnd = buffer.indexOf("\r\n\r\n");
      if (headerEnd === -1) return;
      const header = buffer.slice(0, headerEnd).toString("utf8");
      const m = /Content-Length:\s*(\d+)/i.exec(header);
      if (!m) {
        buffer = Buffer.alloc(0);
        return;
      }
      const len = Number(m[1]);
      const total = headerEnd + 4 + len;
      if (buffer.length < total) return;
      const body = buffer.slice(headerEnd + 4, total).toString("utf8");
      buffer = buffer.slice(total);
      try {
        handleRequest(JSON.parse(body), true);
      } catch {}
    } else {
      const nl = buffer.indexOf("\n");
      if (nl === -1) return;
      const line = buffer.slice(0, nl).toString("utf8").trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      try {
        handleRequest(JSON.parse(line), false);
      } catch {}
    }
  }
});
