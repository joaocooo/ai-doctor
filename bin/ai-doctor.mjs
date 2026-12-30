#!/usr/bin/env node
import { checkConnectivityAndRegion, checkOfficialStatus, diagnoseError } from "../lib/core.mjs";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const showHelp = args.includes("-h") || args.includes("--help");

const diagIdx = args.findIndex((a) => a === "--diagnose" || a === "-d");
const diagQuery = diagIdx !== -1 ? args.slice(diagIdx + 1).filter((a) => !a.startsWith("--")).join(" ") : "";

if (showHelp) {
  console.log(`ai-doctor — Zero-dependency diagnostics for ChatGPT, Claude, Gemini & Codex

Usage:
  npx github:joaocooo/ai-doctor                 Run full connectivity, region & official status check
  npx github:joaocooo/ai-doctor --json          Output machine-readable JSON
  npx github:joaocooo/ai-doctor -d "<error>"    Match an error message to a 4-step recovery checklist

Examples:
  ai-doctor -d "Your card was declined"
  ai-doctor -d "529 overloaded_error"
  ai-doctor -d "account has been disabled"

Full 30-Error Hub: https://www.acyg.cc/en/errors/ (CN: https://www.acyg.cc/errors/)`);
  process.exit(0);
}

if (diagQuery) {
  const res = diagnoseError(diagQuery);
  if (asJson) {
    console.log(JSON.stringify(res, null, 2));
  } else if (!res.matched) {
    console.log(`\n[ai-doctor] ${res.message}\n  EN: ${res.directoryEn}\n  CN: ${res.directoryZh}\n`);
  } else {
    console.log(`\n[ai-doctor] Diagnosis for: "${res.query}"\n`);
    for (const m of res.matches) {
      console.log(`● ${m.code}`);
      console.log(`  Cause : ${m.summary}`);
      m.steps.forEach((s, i) => console.log(`  ${i + 1}. ${s}`));
      console.log(`  Guide (EN): ${m.guideUrlEn}`);
      console.log(`  Guide (CN): ${m.guideUrlZh}\n`);
    }
  }
  process.exit(0);
}

const [conn, status] = await Promise.all([checkConnectivityAndRegion(), checkOfficialStatus()]);

if (asJson) {
  console.log(JSON.stringify({ connectivity: conn, officialStatus: status }, null, 2));
  process.exit(0);
}

console.log("\n=== ai-doctor · AI Connectivity, Region & Status Check ===");
console.log(`Node: ${conn.environment.nodeVersion} (${conn.environment.platform}) | Terminal Proxy Env: ${conn.environment.hasTerminalProxy ? "SET" : "NONE"}`);
console.log(`Egress Country: ${conn.egress.country} (Cloudflare colo: ${conn.egress.colo}, WARP: ${conn.egress.warp || "off"})`);

console.log("\n1) API Endpoint Reachability:");
for (const ep of conn.endpoints) {
  const mark = ep.reachable ? "OK  " : "FAIL";
  console.log(`   [${mark}] ${ep.endpoint.padEnd(34)} ${String(ep.latencyMs).padStart(4)}ms  (${ep.note})`);
}

console.log("\n2) Official Service Status:");
for (const sv of status.services) {
  const mark = sv.state === "none" ? "OK  " : sv.state === "unreachable" ? "WARN" : "DEGR";
  console.log(`   [${mark}] ${sv.provider.padEnd(20)} ${sv.detail} (${sv.latencyMs}ms)`);
}

if (conn.findings.length) {
  console.log("\n3) Detected Issues & Recovery Guides:");
  for (const f of conn.findings) {
    console.log(`   [!] ${f.issue}`);
    console.log(`       EN: ${f.fixUrlEn}`);
    console.log(`       CN: ${f.fixUrlZh}`);
  }
} else {
  console.log("\n3) Summary: Terminal routing, exit region, and official endpoints look healthy.");
}

console.log(`\nLive Status Page : ${status.liveStatusPage}`);
console.log(`30 Error Guides  : ${conn.errorHubEn}\n`);
