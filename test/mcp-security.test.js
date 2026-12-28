import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { detectMcpSecurityRisks } from '../src/aggregator.js';

test('sig-009 acceptance fixture (5/5 cases) passes deterministically', () => {
  const p = existsSync('/workspace/demand-pulse/fixtures/mcp-tool-poisoning.json')
    ? '/workspace/demand-pulse/fixtures/mcp-tool-poisoning.json'
    : '/tmp/sig009.json';
  const fixture = JSON.parse(readFileSync(p, 'utf8'));
  for (const c of fixture.cases) {
    const res = detectMcpSecurityRisks(c.input);
    assert.equal(res.flagged, c.expected.should_flag, `Case ${c.id} should_flag mismatch`);
    if (c.expected.should_flag) {
      assert.ok(res.findings.length > 0, `Case ${c.id} missing findings`);
      assert.equal(res.findings[0].rule_id, c.expected.rule_id, `Case ${c.id} rule_id mismatch`);
      assert.equal(res.findings[0].severity, c.expected.severity, `Case ${c.id} severity mismatch`);
    } else {
      assert.equal(res.findings.length, 0, `Case ${c.id} should have zero findings`);
    }
  }
});
