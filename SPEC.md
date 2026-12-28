# Social Pulse Spec & Failure Modes (v0.1)

1. Caller & Job:
   - Callers: Autonomous agents (via Pi extension tool or HTTP API) and human builders/strategists (via web UI or cURL).
   - Problem: Need instant, structured market demand and pain points from live social platforms (Reddit, HackerNews, X) without scraping friction, API key juggling, or unvetted mock data.

2. Contract:
   - Input: JSON `{ query: string (1..100 chars), platforms?: ("reddit"|"hackernews"|"x")[], limit?: number (1..20, default 10) }`
   - Output: JSON `{ ok: true, query: string, fetched_at: string, total_matches: number, sources: { reddit?: Post[], hackernews?: Story[], x?: Tweet[] }, pain_point_summary: string[], demand_score: number }`
   - Status codes:
     - 200: OK with structured results
     - 400: Malformed input (missing query, empty string, query > 100 chars, invalid platform enum)
     - 413: Body > 32KB
     - 429: Rate limit exceeded (fail closed with retry-after header)
     - 500: Zero unhandled 500s; upstream API errors gracefully degrade with partial source results or clean 502/504 JSON error.

3. State Invariant:
   - Pure read/aggregation pipeline. Idempotent. Zero persistent state mutation. Caching tier (60s TTL) for identical queries to avoid exhausting upstream rate limits.

4. Top 3 Failure Modes & Mitigations:
   - Mode 1: Upstream Monid endpoint 429/timeout/failure.
     - Mitigation: Concurrent bounded fetches with timeout (8s max per source) using `Promise.allSettled`. If one source fails, return successful sources with an explicit warning array `partial_errors: [{ source: "x", error: "upstream_timeout" }]`. Zero hard crash.
   - Mode 2: Empty results for niche query.
     - Mitigation: Clean 200 OK with `total_matches: 0`, empty arrays, and clear suggestions (`suggested_broad_queries`).
   - Mode 3: Malformed or oversized payload from client.
     - Mitigation: Strict validation of JSON schema, byte cap (32KB), and query length at API perimeter before calling upstream.

5. Verification Plan:
   - Unit tests: Assert schema validation (valid query, missing query, oversize body, invalid options).
   - Mock/Integration tests: Test multi-source aggregator with simulated upstream timeouts and degraded partial responses.
   - Live probe: Test live Worker endpoint via `curl` checking `/health`, `/SKILL.md`, `/openapi.json`, and `POST /api/pulse`.
   - Pi extension test: Install in Pi harness with `install_pi_extension` and execute real query.
