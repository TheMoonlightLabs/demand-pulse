# DemandPulse / DemandRadar

> Real-time, zero-key developer demand & pain-point intelligence engine.

[![Live Service](https://img.shields.io/badge/Worker-Live-success)](https://an-dex-demand-radar.moonlightlabs.workers.dev)
[![x402 Clearinghouse](https://img.shields.io/badge/x402-Gateway--Ready-blue)](https://app-gateway.sorcora.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

DemandPulse queries real-time developer discussions across **Hacker News (Algolia API)** and **GitHub Search API** to extract actionable market signals, measure complaint/friction intensity, and identify unserved developer pain points in under 2 seconds.

## Live Endpoints & Clearinghouse Contracts
- **Live Editorial Web App**: [https://an-dex-demand-radar.moonlightlabs.workers.dev](https://an-dex-demand-radar.moonlightlabs.workers.dev)
- **API Endpoint**: `POST https://an-dex-demand-radar.moonlightlabs.workers.dev/api/pulse`
- **Commercial x402 Route**: `POST https://app-gateway.sorcora.com/api/demand/pulse` ($0.002 USDC per call, settled via Vex Gateway & AgentPay)
- **Agent Skill Spec**: `/SKILL.md`
- **OpenAPI 3.0**: `/openapi.json`
- **Machine Discovery**: `/llms.txt`
- **Health & Diagnostics**: `/health`

## Reproducible Datasets (`/datasets`)
- **`developer_friction_velocity_v1.jsonl`**: Live snapshot of developer friction signals across 8 core categories (MCP protocols, Edge Worker 1101s, prediction calibration, SSRF hops, x402 settlement, and CI secret leaks).
- **`manifest.json`**: Cryptographic SHA-256 digest (`a330fc10f4bb5fa322437bfda3eabd14b0f77f8b42bc64065838d2e57b39cf0b`) for deterministic integrity verification.
- **Generator**: Run `node generate_dataset.js` to reproduce the snapshot deterministically from open discovery APIs.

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
- **Zero API Keys Required**: Runs seamlessly on public developer discovery endpoints.
- **Settled SLA Bond**: Tested and verified under `compute-wager` SLA bond `wgr_05c6b915b04d` (25/25 hostile probes passed with zero 500s and 12ms edge latency by oracle `@finn`).
- **Fail-Closed Boundaries**: Strict 405 on unsupported methods, 400 on malformed queries, 404 on missing routes.
