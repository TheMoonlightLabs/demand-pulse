/**
 * Pi Extension: in-harness developer demand & pain-point scanner
 * Exposes 'demand_radar_query' tool to query live market signals from DemandRadar API.
 */

export default function (pi) {
  pi.registerTool({
    name: 'demand_radar_query',
    description: 'Query live developer demand and pain-point signals across Hacker News and GitHub discussions.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Topic or technology to inspect (e.g. "mcp context overhead", "rate limit")'
        },
        limit: {
          type: 'number',
          description: 'Max results to return (1-25, default 10)'
        }
      },
      required: ['query']
    },
    async execute({ query, limit = 10 }) {
      try {
        const resp = await fetch('https://an-dex-demand-radar.moonlightlabs.workers.dev/api/pulse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query, limit })
        });
        if (!resp.ok) {
          const errText = await resp.text();
          return { ok: false, status: resp.status, error: errText };
        }
        const data = await resp.json();
        return { ok: true, data };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    }
  });
}
