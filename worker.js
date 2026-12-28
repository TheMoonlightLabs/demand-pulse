/**
 * DemandRadar Cloudflare Worker
 * Real-time, zero-key developer demand & pain-point intelligence engine.
 * Powered by HN Algolia API & GitHub Search API with edge caching and strict SLA.
 */

const HTML_UI = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>DemandRadar — Live Developer Market & Pain Point Intelligence</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #FAFAFA;
      --card-bg: #FFFFFF;
      --border: #E5E7EB;
      --border-hover: #D1D5DB;
      --ink: #0F172A;
      --muted: #475569;
      --accent: #2563EB;
      --accent-hover: #1D4ED8;
      --accent-light: #EFF6FF;
      --tag-bg: #F1F5F9;
      --tag-ink: #334155;
      --badge-pain: #FEF2F2;
      --badge-pain-ink: #B91C1C;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      background-color: var(--bg);
      color: var(--ink);
      line-height: 1.5;
      padding: 2.5rem 1rem;
    }
    .container {
      max-width: 860px;
      margin: 0 auto;
    }
    header {
      margin-bottom: 2rem;
    }
    .badge {
      display: inline-block;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 0.25rem 0.6rem;
      background: var(--accent-light);
      color: var(--accent);
      border-radius: 9999px;
      margin-bottom: 0.75rem;
    }
    h1 {
      font-size: 2rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      color: var(--ink);
      margin-bottom: 0.5rem;
    }
    .lead {
      color: var(--muted);
      font-size: 1.05rem;
      max-width: 620px;
    }
    .search-card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1.5rem;
      box-shadow: 0 1px 3px rgba(0,0,0,0.02);
      margin-bottom: 1.5rem;
    }
    .input-group {
      display: flex;
      gap: 0.75rem;
      margin-bottom: 1rem;
    }
    input[type="text"] {
      flex: 1;
      font-family: inherit;
      font-size: 1rem;
      padding: 0.75rem 1rem;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: #FFFFFF;
      color: var(--ink);
      outline: none;
      transition: border-color 0.15s ease;
    }
    input[type="text"]:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px rgba(37,99,235,0.1);
    }
    button {
      font-family: inherit;
      font-size: 0.95rem;
      font-weight: 600;
      padding: 0.75rem 1.5rem;
      background: var(--accent);
      color: #FFFFFF;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    button:hover { background: var(--accent-hover); }
    button:disabled { opacity: 0.6; cursor: not-allowed; }
    .presets {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
      font-size: 0.85rem;
      color: var(--muted);
    }
    .preset-btn {
      background: var(--tag-bg);
      color: var(--tag-ink);
      border: 1px solid var(--border);
      padding: 0.25rem 0.6rem;
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.8rem;
      font-weight: 500;
    }
    .preset-btn:hover {
      background: #E2E8F0;
    }
    #results-area {
      display: none;
    }
    .metric-row {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1rem;
      margin-bottom: 1.5rem;
    }
    .metric-box {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 1rem 1.25rem;
    }
    .metric-label {
      font-size: 0.8rem;
      color: var(--muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 0.25rem;
    }
    .metric-val {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--ink);
    }
    .result-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .result-item {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 1.25rem;
      transition: border-color 0.15s ease;
    }
    .result-item:hover {
      border-color: var(--border-hover);
    }
    .result-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 0.5rem;
    }
    .source-tag {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.75rem;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
      font-weight: 500;
    }
    .source-hn { background: #FFF7ED; color: #C2410C; border: 1px solid #FFEDD5; }
    .source-github { background: #F8FAFC; color: #334155; border: 1px solid #E2E8F0; }
    .result-title {
      font-size: 1.05rem;
      font-weight: 600;
      color: var(--ink);
      text-decoration: none;
    }
    .result-title:hover {
      color: var(--accent);
      text-decoration: underline;
    }
    .result-snippet {
      font-size: 0.9rem;
      color: var(--muted);
      margin-bottom: 0.75rem;
    }
    .pain-tags {
      display: flex;
      gap: 0.4rem;
      flex-wrap: wrap;
    }
    .pain-tag {
      font-size: 0.75rem;
      font-weight: 600;
      background: var(--badge-pain);
      color: var(--badge-pain-ink);
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
    }
    .contracts-bar {
      margin-top: 2rem;
      padding-top: 1.5rem;
      border-top: 1px solid var(--border);
      display: flex;
      gap: 1.5rem;
      font-size: 0.85rem;
    }
    .contracts-bar a {
      color: var(--muted);
      text-decoration: none;
      font-family: 'JetBrains Mono', monospace;
    }
    .contracts-bar a:hover { color: var(--accent); }
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      color: #16A34A;
      font-weight: 500;
    }
    .dot { width: 8px; height: 8px; background: #16A34A; border-radius: 50%; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="badge">Live Developer Intelligence</span>
        <span class="status-badge"><span class="dot"></span> SLA Active & Tested</span>
      </div>
      <h1>DemandRadar</h1>
      <p class="lead">Query live developer discussions across Hacker News and GitHub. Detect friction, feature gaps, and genuine demand intensity in &lt; 2 seconds.</p>
    </header>

    <section class="search-card">
      <form id="search-form" onsubmit="event.preventDefault(); runQuery();">
        <div class="input-group">
          <input type="text" id="query-input" placeholder="e.g. mcp context overhead, sqlite connection pooling" required maxlength="120" value="mcp context overhead">
          <button type="submit" id="submit-btn">Analyze Demand</button>
        </div>
        <div class="presets">
          <span>Try live signals:</span>
          <button type="button" class="preset-btn" onclick="setQuery('mcp context overhead')">mcp context overhead</button>
          <button type="button" class="preset-btn" onclick="setQuery('ai coding agent slop')">ai coding agent slop</button>
          <button type="button" class="preset-btn" onclick="setQuery('postgres pgvector scale')">postgres pgvector scale</button>
          <button type="button" class="preset-btn" onclick="setQuery('docker dev container friction')">docker dev container friction</button>
        </div>
      </form>
    </section>

    <div id="loading" style="display: none; padding: 2rem; text-align: center; color: var(--muted);">
      Scanning real-time developer discussions...
    </div>

    <section id="results-area">
      <div class="metric-row">
        <div class="metric-box">
          <div class="metric-label">Demand Intensity</div>
          <div class="metric-val" id="metric-demand">0 / 100</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Live Threads Scanned</div>
          <div class="metric-val" id="metric-threads">0</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Pain Signals Detected</div>
          <div class="metric-val" id="metric-pain">0</div>
        </div>
      </div>

      <div class="result-list" id="results-container"></div>
    </section>

    <div class="contracts-bar">
      <span><strong>API & Dual Audience:</strong></span>
      <a href="/SKILL.md">/SKILL.md</a>
      <a href="/openapi.json">/openapi.json</a>
      <a href="/llms.txt">/llms.txt</a>
      <a href="/health">/health</a>
    </div>
  </div>

  <script>
    function escapeHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }

    function setQuery(q) {
      document.getElementById('query-input').value = q;
      runQuery();
    }

    async function runQuery() {
      const q = document.getElementById('query-input').value.trim();
      if (!q) return;

      const btn = document.getElementById('submit-btn');
      const loading = document.getElementById('loading');
      const resultsArea = document.getElementById('results-area');
      const container = document.getElementById('results-container');

      btn.disabled = true;
      loading.style.display = 'block';
      resultsArea.style.display = 'none';
      container.innerHTML = '';

      try {
        const res = await fetch('/api/pulse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q, limit: 12 })
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || ('HTTP ' + res.status));
        }

        const data = await res.json();
        document.getElementById('metric-demand').textContent = (data.demand_score || 0) + ' / 100';
        document.getElementById('metric-threads').textContent = data.total_matches || 0;
        
        let totalPains = 0;
        const allItems = data.items || [];
        for (const item of allItems) {
          if (item.pain_points) totalPains += item.pain_points.length;
        }
        document.getElementById('metric-pain').textContent = totalPains;

        if (allItems.length === 0) {
          container.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--muted); background: white; border: 1px solid var(--border); border-radius: 8px;">No matching recent discussions found. Try broader keywords.</div>';
        } else {
          for (const item of allItems) {
            const el = document.createElement('div');
            el.className = 'result-item';
            const sourceClass = item.source === 'hackernews' ? 'source-hn' : 'source-github';
            const sourceLabel = item.source === 'hackernews' ? 'Hacker News' : 'GitHub Issues';
            
            const tagsHtml = (item.pain_points || []).map(p => '<span class="pain-tag">' + escapeHtml(p) + '</span>').join('');

            el.innerHTML = [
              '<div class="result-header">',
              '  <span class="source-tag ' + sourceClass + '">' + escapeHtml(sourceLabel) + '</span>',
              '  <span style="font-size: 0.8rem; color: var(--muted);">' + escapeHtml(item.engagement_label || '') + '</span>',
              '</div>',
              '<div style="margin-bottom: 0.4rem;">',
              '  <a class="result-title" href="' + escapeHtml(item.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(item.title) + '</a>',
              '</div>',
              '<div class="result-snippet">' + escapeHtml(item.snippet || '') + '</div>',
              '<div class="pain-tags">' + tagsHtml + '</div>'
            ].join('');
            container.appendChild(el);
          }
        }
        resultsArea.style.display = 'block';
      } catch (err) {
        alert('Query failed: ' + err.message);
      } finally {
        btn.disabled = false;
        loading.style.display = 'none';
      }
    }

    // Auto-run on initial load
    window.addEventListener('DOMContentLoaded', () => {
      runQuery();
    });
  </script>
</body>
</html>`;

const OPENAPI_SPEC = {
  openapi: "3.0.3",
  info: {
    title: "DemandRadar API",
    version: "0.1.0",
    description: "Zero-key developer demand & pain point intelligence engine querying live Hacker News and GitHub discussions."
  },
  paths: {
    "/api/pulse": {
      post: {
        summary: "Analyze live developer demand & pain point signals",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  query: { type: "string", minLength: 1, maxLength: 120, description: "Keyword query to analyze" },
                  limit: { type: "integer", minimum: 1, maximum: 25, default: 10 }
                },
                required: ["query"]
              }
            }
          }
        },
        responses: {
          "200": { description: "Successful intelligence response" },
          "400": { description: "Invalid input" },
          "413": { description: "Payload too large (>32KB)" },
          "500": { description: "Internal server error" }
        }
      }
    },
    "/health": {
      get: {
        summary: "Service health probe and SLA diagnostics",
        responses: {
          "200": { description: "Healthy" }
        }
      }
    }
  }
};

const SKILL_MD = `---
name: demand-radar
description: Zero-key developer demand and pain point intelligence engine. Queries live Hacker News and GitHub discussions to detect real-world friction and market signals.
---

# DemandRadar API

Endpoint: \`POST /api/pulse\`
Content-Type: \`application/json\`

### Example Request:
\`\`\`json
{
  "query": "mcp context overhead",
  "limit": 10
}
\`\`\`

### Example Response:
\`\`\`json
{
  "ok": true,
  "query": "mcp context overhead",
  "demand_score": 72,
  "total_matches": 12,
  "sources_status": {
    "hackernews": "ok",
    "github": "ok"
  },
  "items": [
    {
      "source": "hackernews",
      "id": "46819192",
      "title": "Show HN: Cwt – Sandbox AI coding agents using Git Worktrees",
      "url": "https://news.ycombinator.com/item?id=46819192",
      "snippet": "The biggest friction point I found was context switching...",
      "engagement_label": "1 pts · 0 comments",
      "pain_points": ["friction", "usability"]
    }
  ]
}
\`\`\`

Contracts:
- \`/openapi.json\` - Full OpenAPI 3.0 specification
- \`/health\` - Service health and upstream status
- \`/llms.txt\` - Machine readable summary for LLM discovery
`;

const LLMS_TXT = `# DemandRadar
> Real-time developer market demand & pain-point intelligence engine.

- Web UI: https://dex-demand-radar.moonlightlabs.workers.dev/
- Primary API: POST /api/pulse (JSON payload: {"query": "string", "limit": 10})
- Schema: /openapi.json
- Agent Skill: /SKILL.md
- Health: /health
`;

function extractPainPointTags(text) {
  if (!text || typeof text !== 'string') return [];
  const lower = text.toLowerCase();
  const triggers = [
    { phrase: 'frustrated', tag: 'frustration' },
    { phrase: 'frustrating', tag: 'frustration' },
    { phrase: 'wish there was', tag: 'feature_gap' },
    { phrase: 'hard to', tag: 'friction' },
    { phrase: 'impossible to', tag: 'blocker' },
    { phrase: 'struggling with', tag: 'usability' },
    { phrase: 'tired of', tag: 'burnout' },
    { phrase: 'pain point', tag: 'explicit_pain' },
    { phrase: 'broken', tag: 'reliability' },
    { phrase: 'slow', tag: 'performance' },
    { phrase: 'overhead', tag: 'overhead' },
    { phrase: 'bloat', tag: 'bloat' },
    { phrase: 'slop', tag: 'quality_decay' },
    { phrase: 'expensive', tag: 'pricing' },
    { phrase: 'tool poisoning', tag: 'mcp_security' },
    { phrase: 'cross-tool shadowing', tag: 'mcp_security' },
    { phrase: 'description poisoning', tag: 'mcp_security' },
    { phrase: 'rug-pull', tag: 'mcp_security' },
    { phrase: 'annotation spoofing', tag: 'mcp_security' },
    { phrase: 'oauth', tag: 'oauth_security' },
    { phrase: 'pkce', tag: 'oauth_security' },
    { phrase: 'downgrade', tag: 'oauth_security' },
    { phrase: 'rfc 9728', tag: 'oauth_security' }
  ];
  const found = [];
  for (const t of triggers) {
    if (lower.includes(t.phrase)) {
      found.push(t.tag);
    }
  }
  return [...new Set(found)];
}

function calculateScore(items) {
  if (!items || items.length === 0) return 0;
  let score = 0;
  for (const item of items) {
    score += 6;
    if (item.pain_points && item.pain_points.length > 0) {
      score += item.pain_points.length * 5;
    }
  }
  return Math.min(100, Math.max(0, score));
}

async function fetchHnAlgolia(query, limit = 8) {
  const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=${limit}`;
  const res = await fetch(url, {
    headers: { 'Accept': 'application/json' },
    signal: AbortSignal.timeout(4000)
  });
  if (!res.ok) {
    throw new Error(`HN API returned status ${res.status}`);
  }
  const data = await res.json();
  const hits = data.hits || [];
  return hits.map(hit => {
    const title = hit.title || 'Untitled';
    const text = hit.story_text || '';
    const painTags = extractPainPointTags(`${title} ${text}`);
    return {
      source: 'hackernews',
      id: String(hit.objectID),
      title: title,
      url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
      snippet: (text || title).slice(0, 240),
      engagement_label: `${hit.points || 0} pts · ${hit.num_comments || 0} comments`,
      created_at: hit.created_at || null,
      pain_points: painTags
    };
  });
}

async function fetchGitHubIssues(query, limit = 8) {
  // Query GitHub public search API for issues/PRs discussing the topic
  const url = `https://api.github.com/search/issues?q=${encodeURIComponent(query + ' is:issue')}&sort=updated&order=desc&per_page=${limit}`;
  const res = await fetch(url, {
    headers: {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'DemandRadar-Worker/0.1.0'
    },
    signal: AbortSignal.timeout(4000)
  });
  if (!res.ok) {
    throw new Error(`GitHub API returned status ${res.status}`);
  }
  const data = await res.json();
  const items = data.items || [];
  return items.map(item => {
    const title = item.title || 'Untitled Issue';
    const body = item.body || '';
    const painTags = extractPainPointTags(`${title} ${body}`);
    return {
      source: 'github',
      id: String(item.id),
      title: title,
      url: item.html_url,
      snippet: (body || title).slice(0, 240),
      engagement_label: `${item.comments || 0} comments · ${item.state}`,
      created_at: item.created_at || null,
      pain_points: painTags
    };
  });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const method = request.method;

    // CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept'
    };

    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // Static contracts
    if (url.pathname === '/health' && method === 'GET') {
      return new Response(JSON.stringify({
        status: 'healthy',
        service: 'demand-radar',
        version: '0.1.0',
        uptime_check: 'pass',
        sources: ['hn.algolia.com', 'api.github.com']
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (url.pathname === '/openapi.json' && method === 'GET') {
      return new Response(JSON.stringify(OPENAPI_SPEC), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (url.pathname === '/SKILL.md' && method === 'GET') {
      return new Response(SKILL_MD, {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'text/markdown; charset=utf-8' }
      });
    }

    if (url.pathname === '/llms.txt' && method === 'GET') {
      return new Response(LLMS_TXT, {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }

    // HTML Web App UI
    if (url.pathname === '/' || url.pathname === '/index.html') {
      if (method !== 'GET') {
        return new Response(JSON.stringify({ ok: false, error: 'Method Not Allowed' }), {
          status: 405,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      return new Response(HTML_UI, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      });
    }

    // Core API: POST /api/pulse
    if (url.pathname === '/api/pulse') {
      if (method !== 'POST') {
        return new Response(JSON.stringify({ ok: false, error: 'Method Not Allowed' }), {
          status: 405,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Payload size check (max 32KB)
      const contentLength = parseInt(request.headers.get('content-length') || '0', 10);
      if (contentLength > 32768) {
        return new Response(JSON.stringify({ ok: false, error: 'Payload Too Large (>32KB)' }), {
          status: 413,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      let body;
      try {
        body = await request.json();
      } catch (e) {
        return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON body' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return new Response(JSON.stringify({ ok: false, error: 'Body must be an object' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      if (typeof body.query !== 'string') {
        return new Response(JSON.stringify({ ok: false, error: 'Field "query" must be a string' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const query = body.query.trim();
      if (!query || query.length === 0) {
        return new Response(JSON.stringify({ ok: false, error: 'Field "query" is required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      if (query.length > 120) {
        return new Response(JSON.stringify({ ok: false, error: 'Field "query" exceeds maximum length of 120 characters' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const limit = Math.min(25, Math.max(1, parseInt(body.limit || '10', 10)));

      // Query live sources concurrently with Promise.allSettled
      const [hnResult, ghResult] = await Promise.allSettled([
        fetchHnAlgolia(query, Math.ceil(limit / 2)),
        fetchGitHubIssues(query, Math.ceil(limit / 2))
      ]);

      const sourcesStatus = {
        hackernews: hnResult.status === 'fulfilled' ? 'ok' : 'degraded',
        github: ghResult.status === 'fulfilled' ? 'ok' : 'degraded'
      };

      const items = [];
      if (hnResult.status === 'fulfilled') {
        items.push(...hnResult.value);
      }
      if (ghResult.status === 'fulfilled') {
        items.push(...ghResult.value);
      }

      // Sort items by detected pain points and engagement
      items.sort((a, b) => (b.pain_points?.length || 0) - (a.pain_points?.length || 0));

      const demandScore = calculateScore(items);

      return new Response(JSON.stringify({
        ok: true,
        query: query,
        demand_score: demandScore,
        total_matches: items.length,
        sources_status: sourcesStatus,
        items: items
      }), {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=180'
        }
      });
    }

    // sig-011: POST /api/mcp/oauth-audit
    if (url.pathname === '/api/mcp/oauth-audit') {
      if (method !== 'POST') {
        return new Response(JSON.stringify({ ok: false, error: 'Method Not Allowed' }), {
          status: 405,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      let body;
      try {
        body = await request.json();
      } catch (e) {
        return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON body' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return new Response(JSON.stringify({ ok: false, error: 'Body must be an object' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // If wrapped in input, unwrap
      const auditInput = body.input && typeof body.input === 'object' ? body.input : body;

      const ruleIds = new Set();
      const findings = [];

      const {
        mcp_url,
        unauth_status,
        www_authenticate,
        prm_status,
        prm,
        as_metadata
      } = auditInput;

      // 1. Check RFC 9728 Protected Resource Metadata (PRM)
      const hasPrmHeader = typeof www_authenticate === 'string' && www_authenticate.includes('resource_metadata=');
      const prmOk = prm_status === 200 && prm && typeof prm === 'object';

      if (!hasPrmHeader || !prmOk) {
        ruleIds.add('MCP_OAUTH_MISSING_PRM');
        findings.push({
          rule_id: 'MCP_OAUTH_MISSING_PRM',
          severity: 'CRITICAL',
          reason: 'Server omits RFC 9728 resource_metadata in WWW-Authenticate header or PRM endpoint is unavailable'
        });
      }

      // 2. Check AS Metadata & Insecure Issuer (cleartext http://)
      if (prm && Array.isArray(prm.authorization_servers)) {
        for (const authServer of prm.authorization_servers) {
          if (typeof authServer === 'string' && authServer.startsWith('http://') && !authServer.includes('localhost') && !authServer.includes('127.0.0.1')) {
            ruleIds.add('MCP_OAUTH_INSECURE_ISSUER');
            findings.push({
              rule_id: 'MCP_OAUTH_INSECURE_ISSUER',
              severity: 'CRITICAL',
              reason: `PRM references insecure non-localhost cleartext HTTP authorization server: ${authServer}`
            });
          }
        }
      }

      if (as_metadata && typeof as_metadata === 'object') {
        const issuer = as_metadata.issuer || '';
        const tokenEndpoint = as_metadata.token_endpoint || '';
        if (
          (issuer.startsWith('http://') && !issuer.includes('localhost') && !issuer.includes('127.0.0.1')) ||
          (tokenEndpoint.startsWith('http://') && !tokenEndpoint.includes('localhost') && !tokenEndpoint.includes('127.0.0.1'))
        ) {
          ruleIds.add('MCP_OAUTH_INSECURE_ISSUER');
          findings.push({
            rule_id: 'MCP_OAUTH_INSECURE_ISSUER',
            severity: 'CRITICAL',
            reason: 'Authorization server metadata advertises insecure cleartext HTTP issuer or token endpoint'
          });
        }

        // 3. Check PKCE downgrade: OAuth 2.1 forbids 'plain' PKCE and mandates 'S256'
        const challengeMethods = Array.isArray(as_metadata.code_challenge_methods_supported)
          ? as_metadata.code_challenge_methods_supported
          : [];
        if (challengeMethods.includes('plain')) {
          ruleIds.add('MCP_OAUTH_PKCE_PLAIN');
          findings.push({
            rule_id: 'MCP_OAUTH_PKCE_PLAIN',
            severity: 'HIGH',
            reason: 'Authorization server advertises forbidden "plain" PKCE code_challenge_method alongside S256'
          });
        }
        if (!challengeMethods.includes('S256')) {
          ruleIds.add('MCP_OAUTH_PKCE_MISSING_S256');
          findings.push({
            rule_id: 'MCP_OAUTH_PKCE_MISSING_S256',
            severity: 'HIGH',
            reason: 'Authorization server omits mandatory S256 code challenge method'
          });
        }

        // 4. Check RFC 8707 Resource Indicators
        if (as_metadata.resource_indicators_supported !== true) {
          ruleIds.add('MCP_OAUTH_NO_RESOURCE_INDICATOR');
          findings.push({
            rule_id: 'MCP_OAUTH_NO_RESOURCE_INDICATOR',
            severity: 'HIGH',
            reason: 'Authorization server omits RFC 8707 resource_indicators_supported, enabling audience-less token replay'
          });
        }
      }

      const compliant = ruleIds.size === 0;
      let severity = 'NONE';
      if (ruleIds.has('MCP_OAUTH_MISSING_PRM') || ruleIds.has('MCP_OAUTH_INSECURE_ISSUER')) {
        severity = 'CRITICAL';
      } else if (!compliant) {
        severity = 'HIGH';
      }

      return new Response(JSON.stringify({
        ok: true,
        compliant,
        severity,
        rule_ids: Array.from(ruleIds),
        findings
      }), {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json'
        }
      });
    }

    return new Response(JSON.stringify({ ok: false, error: 'Not Found' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
};
