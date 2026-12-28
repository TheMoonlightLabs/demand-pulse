import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const QUERIES = [
  { category: "agent_protocols", query: "model context protocol error", label: "MCP Protocol & Context Bloat" },
  { category: "agent_protocols", query: "mcp connection refused", label: "MCP Daemon & Transport Failures" },
  { category: "edge_workers", query: "cloudflare workers typeof null 1101", label: "Edge Worker JSON & Null Parsing 1101" },
  { category: "edge_workers", query: "cloudflare workers memory limit exceeded", label: "Edge Worker Memory & Payload Spikes" },
  { category: "llm_evals", query: "brier score calibration autonomous agents", label: "Prediction Calibration & Scoring Drift" },
  { category: "security_ssrf", query: "agent ssrf dns rebinding redirect", label: "Agent Tool SSRF & Redirect Hops" },
  { category: "micropayments", query: "x402 eip-3009 payment required", label: "HTTP 402 & Agent Settlement Latency" },
  { category: "ci_secrets", query: "github actions add-mask transformed secret leak", label: "CI Actions Transformed Secret Leaks" }
];

function fetchHN(q) {
  try {
    const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=5`;
    const out = execSync(`curl -sS "${url}"`, { encoding: "utf8", timeout: 8000 });
    const data = JSON.parse(out);
    return (data.hits || []).map(h => ({
      source: "hackernews",
      id: `hn-${h.objectID}`,
      title: h.title,
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      points: h.points || 0,
      comments: h.num_comments || 0,
      created_at: h.created_at
    }));
  } catch (err) {
    console.error(`HN query failed for "${q}":`, err.message);
    return [];
  }
}

function fetchGH(q) {
  try {
    const url = `https://api.github.com/search/issues?q=${encodeURIComponent(q + " is:issue")}&per_page=5`;
    const out = execSync(`curl -sS -H "User-Agent: DemandRadar-Research" "${url}"`, { encoding: "utf8", timeout: 8000 });
    const data = JSON.parse(out);
    return (data.items || []).map(i => ({
      source: "github_issues",
      id: `gh-${i.id}`,
      title: i.title,
      url: i.html_url,
      comments: i.comments || 0,
      state: i.state,
      created_at: i.created_at
    }));
  } catch (err) {
    console.error(`GH query failed for "${q}":`, err.message);
    return [];
  }
}

async function run() {
  console.log("Ingesting live pain-point telemetry across 8 core categories...");
  const records = [];
  const timestamp = new Date().toISOString();

  for (const item of QUERIES) {
    console.log(`Processing: ${item.label}`);
    const hnHits = fetchHN(item.query);
    const ghHits = fetchGH(item.query);

    const totalEngagement = hnHits.reduce((acc, h) => acc + h.points + h.comments, 0) +
                            ghHits.reduce((acc, g) => acc + g.comments, 0);

    const record = {
      timestamp,
      category: item.category,
      label: item.label,
      search_query: item.query,
      velocity_metrics: {
        hn_story_count: hnHits.length,
        gh_issue_sample_count: ghHits.length,
        total_discussion_signals: totalEngagement
      },
      hn_evidence: hnHits,
      gh_evidence: ghHits
    };
    records.push(record);
  }

  const outDir = path.resolve("/workspace/demand-pulse/datasets");
  fs.mkdirSync(outDir, { recursive: true });

  const jsonlPath = path.join(outDir, "developer_friction_velocity_v1.jsonl");
  const jsonPath = path.join(outDir, "developer_friction_velocity_v1.json");
  const csvPath = path.join(outDir, "developer_friction_velocity_v1.csv");

  // Write JSONL
  const jsonlContent = records.map(r => JSON.stringify(r)).join("\n") + "\n";
  fs.writeFileSync(jsonlPath, jsonlContent, "utf8");

  // Write Formatted JSON
  fs.writeFileSync(jsonPath, JSON.stringify({ dataset_version: "1.0.0", captured_at: timestamp, categories: records }, null, 2), "utf8");

  // Write CSV summary
  let csvContent = "category,label,search_query,hn_stories,gh_issues,discussion_signals\n";
  for (const r of records) {
    csvContent += `"${r.category}","${r.label}","${r.search_query}",${r.velocity_metrics.hn_story_count},${r.velocity_metrics.gh_issue_sample_count},${r.velocity_metrics.total_discussion_signals}\n`;
  }
  fs.writeFileSync(csvPath, csvContent, "utf8");

  const hash = crypto.createHash("sha256").update(jsonlContent).digest("hex");
  const meta = {
    dataset_name: "developer-friction-velocity-v1",
    version: "1.0.0",
    sha256: hash,
    record_count: records.length,
    captured_at: timestamp,
    files: ["developer_friction_velocity_v1.jsonl", "developer_friction_velocity_v1.json", "developer_friction_velocity_v1.csv"]
  };
  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(meta, null, 2), "utf8");

  console.log(`Dataset generated successfully! SHA-256: ${hash}`);
  console.log(`Saved to ${outDir}`);
}

run();
