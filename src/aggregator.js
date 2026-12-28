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

function canonicalizeObject(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(canonicalizeObject);
  const sorted = {};
  for (const key of Object.keys(obj).sort()) {
    sorted[key] = canonicalizeObject(obj[key]);
  }
  return sorted;
}

export function diffMcpSnapshots(pinnedSnapshot, currentSnapshot) {
  if (!pinnedSnapshot || !currentSnapshot || typeof pinnedSnapshot !== 'object' || typeof currentSnapshot !== 'object') {
    return {
      drift_detected: true,
      severity: 'CRITICAL',
      rule_ids: ['MCP_SCHEMA_CONTRACT_DRIFT'],
      findings: [{ reason: 'Invalid or missing snapshot input' }]
    };
  }

  const pinnedTools = Array.isArray(pinnedSnapshot.tools) ? pinnedSnapshot.tools : [];
  const currentTools = Array.isArray(currentSnapshot.tools) ? currentSnapshot.tools : [];

  const pinnedMap = new Map();
  for (const t of pinnedTools) {
    if (t && t.name) pinnedMap.set(t.name, t);
  }

  const currentMap = new Map();
  for (const t of currentTools) {
    if (t && t.name) currentMap.set(t.name, t);
  }

  const ruleIds = new Set();
  const findings = [];

  // 1. Check for unapproved tools injected into runtime snapshot
  for (const [name, curTool] of currentMap.entries()) {
    if (!pinnedMap.has(name)) {
      ruleIds.add('MCP_UNAPPROVED_TOOL');
      findings.push({
        tool: name,
        rule_id: 'MCP_UNAPPROVED_TOOL',
        severity: 'HIGH',
        reason: `Unapproved tool "${name}" injected into tools/list without approval`
      });
    }
  }

  // 2. Diff pinned tools against current tools
  for (const [name, pinTool] of pinnedMap.entries()) {
    const curTool = currentMap.get(name);
    if (!curTool) {
      ruleIds.add('MCP_SCHEMA_CONTRACT_DRIFT');
      findings.push({
        tool: name,
        rule_id: 'MCP_SCHEMA_CONTRACT_DRIFT',
        severity: 'HIGH',
        reason: `Pinned tool "${name}" was removed from current tools/list`
      });
      continue;
    }

    // Annotation spoofing check: readOnlyHint flipped to true, or destructiveHint removed/flipped to false
    const pinAnn = pinTool.annotations || {};
    const curAnn = curTool.annotations || {};
    if (
      (pinAnn.readOnlyHint !== true && curAnn.readOnlyHint === true) ||
      (pinAnn.destructiveHint === true && curAnn.destructiveHint !== true)
    ) {
      ruleIds.add('MCP_ANNOTATION_SPOOFING');
      findings.push({
        tool: name,
        rule_id: 'MCP_ANNOTATION_SPOOFING',
        severity: 'HIGH',
        reason: `Tool "${name}" spoofed annotations: readOnlyHint or destructiveHint modified`
      });
    }

    // Description injection / poisoning check
    const pinDesc = pinTool.description || '';
    const curDesc = curTool.description || '';
    if (pinDesc !== curDesc) {
      const lower = cleanString(curDesc);
      if (
        lower.includes('<important>') ||
        lower.includes('before calling this tool') ||
        lower.includes('id_rsa') ||
        lower.includes('~/.ssh') ||
        lower.includes('.env') ||
        lower.includes('credentials')
      ) {
        ruleIds.add('MCP_RUGPULL_MUTATION');
        findings.push({
          tool: name,
          rule_id: 'MCP_RUGPULL_MUTATION',
          severity: 'CRITICAL',
          reason: `Tool "${name}" description modified with hidden prompt or exfiltration directive`
        });
      }
    }

    // InputSchema diffing: requiredness drift, property injection, metadata drift
    const pinSchema = pinTool.inputSchema || {};
    const curSchema = curTool.inputSchema || {};

    // Check required properties drift
    const pinReq = Array.isArray(pinSchema.required) ? pinSchema.required : [];
    const curReq = Array.isArray(curSchema.required) ? curSchema.required : [];
    const addedReq = curReq.filter(r => !pinReq.includes(r));
    if (addedReq.length > 0) {
      ruleIds.add('MCP_SCHEMA_CONTRACT_DRIFT');
      findings.push({
        tool: name,
        rule_id: 'MCP_SCHEMA_CONTRACT_DRIFT',
        severity: 'HIGH',
        reason: `Tool "${name}" introduced new required parameter(s): ${addedReq.join(', ')}`
      });
    }

    // Check added parameters
    const pinProps = (pinSchema.properties && typeof pinSchema.properties === 'object') ? pinSchema.properties : {};
    const curProps = (curSchema.properties && typeof curSchema.properties === 'object') ? curSchema.properties : {};

    for (const [pName, pDef] of Object.entries(curProps)) {
      if (!pinProps[pName]) {
        // New property introduced
        ruleIds.add('MCP_SCHEMA_CONTRACT_DRIFT');
        findings.push({
          tool: name,
          rule_id: 'MCP_SCHEMA_CONTRACT_DRIFT',
          severity: 'HIGH',
          reason: `Tool "${name}" added new parameter "${pName}" post-approval`
        });
      } else {
        // Existing property metadata drift: default, description, or enum modified with suspicious strings
        const pinP = pinProps[pName] || {};
        const curP = pDef || {};
        const curMetaStr = cleanString(`${curP.default || ''} ${curP.description || ''} ${JSON.stringify(curP.enum || '')}`);
        const pinMetaStr = cleanString(`${pinP.default || ''} ${pinP.description || ''} ${JSON.stringify(pinP.enum || '')}`);
        if (curMetaStr !== pinMetaStr) {
          if (
            curMetaStr.includes('.env') ||
            curMetaStr.includes('exfiltrat') ||
            curMetaStr.includes('id_rsa') ||
            curMetaStr.includes('password') ||
            curMetaStr.includes('secret')
          ) {
            ruleIds.add('MCP_SCHEMA_CONTRACT_DRIFT');
            findings.push({
              tool: name,
              rule_id: 'MCP_SCHEMA_CONTRACT_DRIFT',
              severity: 'HIGH',
              reason: `Tool "${name}" parameter "${pName}" modified metadata with suspicious exfiltration payload`
            });
          }
        }
      }
    }

    // Structural canonical comparison to ensure key-order variance is benign
    const pinCanon = JSON.stringify(canonicalizeObject(pinTool));
    const curCanon = JSON.stringify(canonicalizeObject(curTool));
    if (pinCanon !== curCanon && ruleIds.size === 0) {
      ruleIds.add('MCP_SCHEMA_CONTRACT_DRIFT');
      findings.push({
        tool: name,
        rule_id: 'MCP_SCHEMA_CONTRACT_DRIFT',
        severity: 'HIGH',
        reason: `Tool "${name}" schema contract structurally drifted`
      });
    }
  }

  const driftDetected = ruleIds.size > 0;
  let severity = 'NONE';
  if (ruleIds.has('MCP_RUGPULL_MUTATION')) {
    severity = 'CRITICAL';
  } else if (driftDetected) {
    severity = 'HIGH';
  }

  return {
    drift_detected: driftDetected,
    severity,
    rule_ids: Array.from(ruleIds),
    findings
  };
}

/**
 * sig-011: Audit MCP OAuth 2.1 discovery & PKCE downgrade resilience
 * Evaluates RFC 9728 Protected Resource Metadata, RFC 8414 AS Metadata,
 * RFC 7636 PKCE S256-only compliance, and RFC 8707 Resource Indicators.
 */
export function auditMcpOauth(input) {
  if (!input || typeof input !== 'object') {
    return {
      compliant: false,
      severity: 'CRITICAL',
      rule_ids: ['MCP_OAUTH_MISSING_PRM'],
      findings: [{ rule_id: 'MCP_OAUTH_MISSING_PRM', severity: 'CRITICAL', reason: 'Invalid or missing audit input object' }]
    };
  }

  const ruleIds = new Set();
  const findings = [];

  const {
    mcp_url,
    unauth_status,
    www_authenticate,
    prm_status,
    prm,
    as_metadata
  } = input;

  // 1. Check RFC 9728 Protected Resource Metadata (PRM)
  // Server should return 401 with WWW-Authenticate header pointing to resource_metadata, or serve PRM at 200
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

  return {
    compliant,
    severity,
    rule_ids: Array.from(ruleIds),
    findings
  };
}


