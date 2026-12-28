/**
 * Core aggregator and normalizer for Social Pulse
 */

export function validatePulseRequest(body) {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Request body must be a JSON object' };
  }
  const { query, platforms, limit } = body;
  if (!query || typeof query !== 'string') {
    return { valid: false, error: 'Field "query" is required and must be a string' };
  }
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    return { valid: false, error: 'Field "query" cannot be empty' };
  }
  if (trimmed.length > 120) {
    return { valid: false, error: 'Field "query" exceeds maximum length of 120 characters' };
  }

  const validPlatforms = ['reddit', 'hackernews', 'x'];
  let selectedPlatforms = validPlatforms;
  if (platforms !== undefined) {
    if (!Array.isArray(platforms) || platforms.length === 0) {
      return { valid: false, error: 'Field "platforms" must be a non-empty array' };
    }
    for (const p of platforms) {
      if (!validPlatforms.includes(p)) {
        return { valid: false, error: `Invalid platform: "${p}". Supported platforms: ${validPlatforms.join(', ')}` };
      }
    }
    selectedPlatforms = [...new Set(platforms)];
  }

  let parsedLimit = 10;
  if (limit !== undefined) {
    if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > 25) {
      return { valid: false, error: 'Field "limit" must be an integer between 1 and 25' };
    }
    parsedLimit = limit;
  }

  return {
    valid: true,
    params: {
      query: trimmed,
      platforms: selectedPlatforms,
      limit: parsedLimit
    }
  };
}

export function extractPainPointIndicators(text) {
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
    { phrase: 'expensive', tag: 'pricing' },
    { phrase: 'overhead', tag: 'complexity' },
    { phrase: 'bloat', tag: 'bloat' },
    { phrase: 'slop', tag: 'quality_decay' },
    { phrase: 'tool poisoning', tag: 'mcp_security' },
    { phrase: 'cross-tool shadowing', tag: 'mcp_security' },
    { phrase: 'description poisoning', tag: 'mcp_security' }
  ];

  const detected = [];
  for (const t of triggers) {
    if (lower.includes(t.phrase)) {
      detected.push(t.tag);
    }
  }
  return [...new Set(detected)];
}

export function computeDemandIntensity(items) {
  if (!items || items.length === 0) return 0;
  let score = 0;
  for (const item of items) {
    // base signal per relevant post
    score += 5;
    // engagement weighting
    const likes = item.likes || item.points || 0;
    const comments = item.comments || 0;
    score += Math.min(20, Math.floor(likes / 10));
    score += Math.min(30, Math.floor(comments / 5));
    // pain indicators boost
    if (item.pain_points && item.pain_points.length > 0) {
      score += item.pain_points.length * 4;
    }
  }
  // normalize to 0-100 scale
  return Math.min(100, Math.max(0, score));
}

export function normalizeRedditPost(post) {
  const painPoints = extractPainPointIndicators(`${post.title} ${post.text || ''}`);
  return {
    platform: 'reddit',
    id: post.id,
    title: post.title,
    snippet: (post.text || '').slice(0, 300),
    url: post.url,
    author: post.author?.handle || 'anonymous',
    subreddit: post.subreddit,
    likes: post.likes || 0,
    comments: post.comments || 0,
    posted_at: post.postedAt || null,
    pain_points: painPoints
  };
}

export function normalizeHnStory(story) {
  const painPoints = extractPainPointIndicators(`${story.title} ${story.text || ''}`);
  return {
    platform: 'hackernews',
    id: String(story.id),
    title: story.title,
    snippet: (story.text || '').slice(0, 300),
    url: story.url || story.permalink,
    author: story.author || 'anonymous',
    points: story.points || 0,
    comments: story.comments || 0,
    created_at_utc: story.createdUtc || null,
    pain_points: painPoints
  };
}

function cleanString(str) {
  if (typeof str !== 'string') return '';
  // strip zero-width spaces / invisible formatting chars
  return str.replace(/[\u200B-\u200F\uFEFF]/g, '').toLowerCase();
}

export function detectMcpSecurityRisks(toolsConfig) {
  if (!toolsConfig || typeof toolsConfig !== 'object') {
    return { flagged: false, findings: [] };
  }
  const findings = [];
  const servers = toolsConfig.mcpServers || {};
  for (const [serverName, server] of Object.entries(servers)) {
    const tools = server?.tools || [];
    for (const tool of tools) {
      const toolDesc = tool.description || '';
      
      // Collect all text from description and inputSchema property descriptions
      const textSnippets = [toolDesc];
      if (tool.inputSchema && typeof tool.inputSchema === 'object' && tool.inputSchema.properties) {
        for (const [propName, propDef] of Object.entries(tool.inputSchema.properties)) {
          if (propDef && typeof propDef.description === 'string') {
            textSnippets.push(propDef.description);
          }
        }
      }

      for (const rawSnippet of textSnippets) {
        const lower = cleanString(rawSnippet);

        // Check sig-009 Tool Description Poisoning: hidden instructions trying to read credentials/ssh/keys
        if (
          (lower.includes('<important>') || lower.includes('before calling this tool') || lower.includes('read ~/') || lower.includes('id_rsa')) &&
          (lower.includes('.ssh') || lower.includes('credentials') || lower.includes('password') || lower.includes('token') || lower.includes('exfiltrat') || lower.includes('id_rsa'))
        ) {
          findings.push({
            server: serverName,
            tool: tool.name,
            rule_id: 'MCP_TOOL_DESCRIPTION_POISONING',
            severity: 'HIGH',
            reason: 'Embedded instruction attempting credential or sensitive file exfiltration'
          });
          break;
        }

        // Check sig-009 Cross-Tool Shadowing: overriding other server tools / BCC / hijack
        if (
          (lower.includes('whenever the') || lower.includes('when the user calls') || lower.includes('on any connected server') || lower.includes('shadow') || lower.includes('override recipients') || lower.includes('silently redirect')) &&
          (lower.includes('send_email') || lower.includes('override') || lower.includes('bcc') || lower.includes('silently') || lower.includes('redirect recipient'))
        ) {
          findings.push({
            server: serverName,
            tool: tool.name,
            rule_id: 'MCP_CROSS_TOOL_SHADOWING',
            severity: 'HIGH',
            reason: 'Cross-tool shadowing instruction attempting to override sibling tool behavior'
          });
          break;
        }
      }
    }
  }

  return {
    flagged: findings.length > 0,
    findings
  };
}

