# ai-doctor — AI Connectivity, Region & Error Troubleshooter (CLI + MCP Server)

Zero-dependency Node.js (>= 18) CLI & MCP server to diagnose **ChatGPT / OpenAI**, **Claude / Anthropic**, **Google Gemini**, and **Codex / Cursor** issues directly from your terminal or coding agent.

- **Instant CLI check**: Tests terminal proxy variables (never prints API keys), detects Cloudflare egress country/region blocks (e.g. Hong Kong/unsupported exits), measures reachability to OpenAI / Anthropic / Gemini APIs, and pulls real-time official status.
- **Error Lookup**: Matches exact error messages (`Your card was declined`, `Your account has been disabled`, `529 overloaded_error`, `429 insufficient_quota`, `We couldn't verify your phone number`, `Error 1020`) to actionable 4-step checklists.
- **Built-in MCP Server**: Plug directly into **Claude Code**, **Cursor**, **Windsurf**, or **Antigravity**.
- **Privacy First**: 0 dependencies, 100% local execution, never reads or sends your API keys or chat data.

---

## Quick Start (No Install Needed)

```bash
# Run full connectivity, exit region, and official status check
npx github:joaocooo/ai-doctor

# Output JSON for scripts/CI
npx github:joaocooo/ai-doctor --json

# Diagnose an exact error message or HTTP status code
npx github:joaocooo/ai-doctor -d "Your card was declined"
npx github:joaocooo/ai-doctor -d "529 overloaded_error"
npx github:joaocooo/ai-doctor -d "account has been disabled"
```

## Use as an MCP Server (Claude Code / Cursor / Windsurf)

Add to your MCP configuration (`~/.claude.json`, `.cursor/mcp.json`, etc.):

```json
{
  "mcpServers": {
    "ai-doctor": {
      "command": "npx",
      "args": ["-y", "--package=github:joaocooo/ai-doctor", "ai-doctor-mcp"]
    }
  }
}
```

### Available MCP Tools
| Tool | Purpose |
| :--- | :--- |
| `check_ai_connectivity` | Checks terminal proxy env, Cloudflare egress country compliance, and OpenAI/Anthropic/Gemini API reachability |
| `check_ai_official_status` | Queries official public status endpoints (`status.openai.com`, `status.claude.com`, Google Apps Status) |
| `diagnose_ai_error` | Matches verbatim error messages / HTTP codes to root causes and step-by-step fix links |

---

## 中文说明

零依赖开源命令行与 MCP 排障工具，专治 **Claude Code / Cursor / Codex / ChatGPT / Gemini** 连不上、地区受限、529/429、拒付和降智：

- 一行命令自检本机终端代理变量、出口地区是否落入受限区、以及三家官方 API 实时状态：
  ```bash
  npx github:joaocooo/ai-doctor
  ```
- 按报错原话秒查排查步骤：
  ```bash
  npx github:joaocooo/ai-doctor -d "Your card was declined"
  ```

## Full Web Reference (Zero Login)
- **30-Error Troubleshooting Hub (EN)**: https://www.acyg.cc/en/errors/?utm_source=ai_doctor_cli&utm_medium=tool
- **30 条英文报错急救库（中文）**: https://www.acyg.cc/errors/?utm_source=ai_doctor_cli&utm_medium=tool
- **Live Official Status Monitor**: https://www.acyg.cc/status/?utm_source=ai_doctor_cli&utm_medium=tool
- **Local Screenshot Redactor & Cost Calculator**: https://www.acyg.cc/tools/?utm_source=ai_doctor_cli&utm_medium=tool

## License
MIT
