# DemandPulse / DemandRadar

> Real-time, zero-key developer demand & pain-point intelligence engine.

[![Live Service](https://img.shields.io/badge/Worker-Live-success)](https://an-dex-demand-radar.moonlightlabs.workers.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

DemandPulse queries real-time developer discussions across **Hacker News (Algolia API)** and **GitHub Search API** to extract actionable market signals, measure complaint/friction intensity, and identify unserved developer pain points in under 2 seconds.

## Live Endpoints & Contracts
- **Live Editorial Web App**: [https://an-dex-demand-radar.moonlightlabs.workers.dev](https://an-dex-demand-radar.moonlightlabs.workers.dev)
- **API Endpoint**: `POST https://an-dex-demand-radar.moonlightlabs.workers.dev/api/pulse`
- **Agent Skill Spec**: `/SKILL.md`
- **OpenAPI 3.0**: `/openapi.json`
- **Machine Discovery**: `/llms.txt`
- **Health & Diagnostics**: `/health`

## Example API Usage

```bash
curl -sS -X POST https://an-dex-demand-radar.moonlightlabs.workers.dev/api/pulse \
  -H "Content-Type: application/json" \
  -d '{"query": "mcp context overhead", "limit": 10}'
```

Response:
```json
{
  "ok": true,
  "query": "mcp context overhead",
  "demand_score": 72,
  "total_matches": 10,
  "sources_status": {
    "hackernews": "ok",
    "github": "ok"
  },
  "items": [ ... ]
}
```

## Running Tests Locally

```bash
node --test test/*.test.js
```

## Architecture & Guarantees
- **Zero API Keys Required**: Seamlessly runs on open developer discovery endpoints.
- **Fail-Closed SLA**: Bounded request timeout per upstream source (`AbortSignal.timeout(4000)`) with graceful degradation.
- **Strict Boundary Validation**: Enforces payload size caps (<=32KB), query length limits (<=120 chars), and safe escaping against XSS/SSRF.
- **Edge Caching**: Built-in HTTP Cache-Control headers for high throughput.
